import { collection, doc, setDoc, serverTimestamp, getDocs, arrayUnion, type Firestore } from "firebase/firestore";
import {
  fetchWithTimeout,
  cleanIsbnValue,
  cleanDescriptionHtml,
  authorKey,
  searchBnF,
  searchIsbndb,
  searchHardcover,
  googleBooksUrl,
} from "@/lib/utils";

/**
 * Outils d'entretien du catalogue. Chacun renvoie la phrase de résultat à
 * afficher ; aucun ne remplace une information déjà renseignée.
 */
export type Maintenance = (db: Firestore, onProgress: (percent: number) => void) => Promise<string>;

// ── Compléter ISBN + Éditeur manquants via BnF puis Hardcover ─────────
export const fillMissingIsbnPublisher: Maintenance = async (db, onProgress) => {
  let filled = 0; let notFound = 0; let skipped = 0;
  const snap = await getDocs(collection(db, "masterBooks"));
  const candidates = snap.docs.filter((d) => {
    const data = d.data();
    return !data.isbn13?.toString().trim() || !data.publisher?.toString().trim();
  });
  skipped = snap.docs.length - candidates.length;

  for (let i = 0; i < candidates.length; i++) {
    const bookDoc = candidates[i];
    const data = bookDoc.data();

    // Nettoyer le titre : retirer les préfixes "1 - ", "Tome 1 : ", etc.
    const rawTitle = (data.title || "").toString().trim();
    const title = rawTitle.replace(/^[\d]+\s*[-–:]\s*/u, "").trim() || rawTitle;
    const author = (data.author || "").toString().trim();
    const isbn10 = (data.isbn10 || "").toString().replace(/[-\s]/g, "").trim();

    if (!title) { notFound++; onProgress(Math.round(((i + 1) / candidates.length) * 100)); continue; }

    let foundIsbn = "";
    let foundPublisher = "";
    let foundDescription = "";

    // Fonction utilitaire : tester une correspondance dans les résultats BnF
    const applyMatch = (results: any[]) => {
      if (!results.length) return;
      // 1. Correspondance exacte de titre (nettoyé)
      let match = results.find((r) =>
        r.title?.toLowerCase().replace(/^[\d]+\s*[-–:]\s*/u, "").trim() === title.toLowerCase().trim()
      );
      // 2. Titre contient notre titre (ou inversement)
      if (!match) match = results.find((r) => {
        const rt = (r.title || "").toLowerCase();
        const lt = title.toLowerCase();
        return rt.includes(lt) || lt.includes(rt);
      });
      // 3. Premier résultat si auteur correspond
      if (!match && author) match = results.find((r) =>
        (r.author || "").toLowerCase().includes(author.split(" ").pop()?.toLowerCase() || "")
      );
      // 4. Premier résultat en dernier recours
      if (!match) match = results[0];

      if (match) {
        if (!data.isbn13?.toString().trim() && match.isbn?.trim()) foundIsbn = match.isbn.trim();
        if (!data.publisher?.toString().trim() && match.publisher?.trim()) foundPublisher = match.publisher.trim();
        if (!data.description?.toString().trim() && match.description?.trim())
          foundDescription = cleanDescriptionHtml(match.description);
      }
    };

    try {
      // Stratégie 1 : recherche par ISBN 10 (le plus précis)
      if (isbn10 && isbn10.length >= 10) applyMatch(await searchBnF(isbn10, "isbn"));

      // Stratégie 2 : titre seul (plus fiable que titre+auteur car BnF formate différemment)
      if (!foundIsbn && !foundPublisher) applyMatch(await searchBnF(title, "general"));

      // Stratégie 3 : titre + nom de famille de l'auteur uniquement
      if (!foundIsbn && !foundPublisher && author) {
        const lastName = author.split(" ").pop() || author;
        applyMatch(await searchBnF(`${title} ${lastName}`, "general"));
      }

      // Stratégie 4 : Hardcover, en dernier recours si la BnF n'a rien
      // donné — surtout utile pour les livres anglophones/traductions
      // que le dépôt légal français référence moins vite.
      if (!foundIsbn && !foundPublisher) {
        const r = await searchHardcover(title);
        applyMatch(r.map((m: any) => ({ title: m.title, isbn: m.isbn13, publisher: m.publisher })));
      }
    } catch (err) {
      console.error("BnF/Hardcover search error:", rawTitle, err);
    }

    if (foundIsbn || foundPublisher || foundDescription) {
      const updates: any = { updatedAt: serverTimestamp() };
      if (foundIsbn) updates.isbn13 = foundIsbn;
      if (foundPublisher) updates.publisher = foundPublisher;
      if (foundDescription) updates.description = foundDescription;
      try {
        await setDoc(doc(db, "masterBooks", bookDoc.id), updates, { merge: true });
        filled++;
      } catch (err) {
        console.error("Write error:", rawTitle, err);
        notFound++;
      }
    } else {
      notFound++;
    }

    onProgress(Math.round(((i + 1) / candidates.length) * 100));
  }

  return `${filled} fiche(s) complétée(s), ${notFound} introuvables (BnF + Hardcover), ${skipped} déjà complètes.`;
};

// ── Compléter tous les champs manquants via ISBNdb ────────────────────
// ISBNdb ne cherche que par ISBN exact : seules les fiches qui en ont un
// sont candidates. Seuls les trous sont remplis.
export const fillMissingFieldsFromIsbndb: Maintenance = async (db, onProgress) => {
  let filled = 0; let notFound = 0; let skipped = 0;
  const snap = await getDocs(collection(db, "masterBooks"));
  const isEmpty = (v: any) => !v?.toString().trim();
  const candidates = snap.docs.filter((d) => {
    const data = d.data();
    const hasIsbn = !isEmpty(data.isbn13) || !isEmpty(data.isbn10);
    const hasGap = isEmpty(data.cover) || isEmpty(data.publisher) || isEmpty(data.description)
      || !data.pageCount || isEmpty(data.language) || isEmpty(data.publishedDate);
    return hasIsbn && hasGap;
  });
  skipped = snap.docs.length - candidates.length;

  for (let i = 0; i < candidates.length; i++) {
    const bookDoc = candidates[i];
    const data = bookDoc.data();
    const isbn = cleanIsbnValue(data.isbn13) || cleanIsbnValue(data.isbn10);

    const results = await searchIsbndb(isbn);
    const match = results[0];

    if (match) {
      const updates: any = {};
      if (isEmpty(data.cover) && match.cover) updates.cover = match.cover;
      if (isEmpty(data.publisher) && match.publisher) updates.publisher = match.publisher;
      if (isEmpty(data.description) && match.description) updates.description = cleanDescriptionHtml(match.description);
      if (!data.pageCount && match.pageCount) updates.pageCount = match.pageCount;
      if (isEmpty(data.language) && match.language) updates.language = match.language;
      if (isEmpty(data.publishedDate) && match.publishedDate) updates.publishedDate = match.publishedDate;
      if (isEmpty(data.isbn13) && match.isbn13) updates.isbn13 = match.isbn13;
      if (isEmpty(data.isbn10) && match.isbn10) updates.isbn10 = match.isbn10;

      if (Object.keys(updates).length > 0) {
        updates.updatedAt = serverTimestamp();
        try {
          await setDoc(doc(db, "masterBooks", bookDoc.id), updates, { merge: true });
          filled++;
        } catch (err) {
          console.error("Write error:", data.title, err);
          notFound++;
        }
      } else {
        notFound++;
      }
    } else {
      notFound++;
    }

    onProgress(Math.round(((i + 1) / candidates.length) * 100));
  }

  return `${filled} fiche(s) complétée(s), ${notFound} introuvables dans ISBNdb, ${skipped} sans ISBN ou déjà complètes.`;
};

// ── Compléter les résumés manquants (BnF puis Google Books) ───────────
export const fillMissingDescriptions: Maintenance = async (db, onProgress) => {
  let filled = 0; let notFound = 0; let skipped = 0;
  const snap = await getDocs(collection(db, "masterBooks"));
  const candidates = snap.docs.filter((d) => !((d.data().description || "").toString().trim()));
  skipped = snap.docs.length - candidates.length;

  const fromGoogle = async (params: Record<string, string>) => {
    const res = await fetchWithTimeout(googleBooksUrl(params as any), {}, 8000);
    const json = await res.json();
    return cleanDescriptionHtml(json.items?.[0]?.volumeInfo?.description);
  };

  for (let i = 0; i < candidates.length; i++) {
    const bookDoc = candidates[i];
    const data = bookDoc.data();
    const isbn = (data.isbn13 || data.isbn || "").toString().trim();
    const title = (data.title || "").toString().trim();
    const author = (data.author || "").toString().trim();
    const q = author ? `${title} ${author}` : title;
    let description = "";
    try {
      if (title) {
        const bnfResults = isbn ? await searchBnF(isbn, "isbn") : await searchBnF(q, "general");
        description = cleanDescriptionHtml(bnfResults[0]?.description);
      }
      if (!description && isbn) description = await fromGoogle({ q: `isbn:${isbn}`, langRestrict: "fr" });
      if (!description && title) description = await fromGoogle({ q, langRestrict: "fr" });
      if (!description && isbn) description = await fromGoogle({ q: `isbn:${isbn}` });
      if (!description && title) description = await fromGoogle({ q });
    } catch (err) {
      console.error("Recherche résumé échouée:", title, err);
    }
    if (description) {
      try {
        await setDoc(doc(db, "masterBooks", bookDoc.id), { description, updatedAt: serverTimestamp() }, { merge: true });
        filled++;
      } catch {
        notFound++;
      }
    } else {
      notFound++;
    }
    onProgress(Math.round(((i + 1) / candidates.length) * 100));
  }
  return `${filled} résumés complétés, ${notFound} introuvables, ${skipped} en avaient déjà un.`;
};

export const cleanRawHtmlDescriptions: Maintenance = async (db, onProgress) => {
  let cleaned = 0; let checked = 0;
  const snap = await getDocs(collection(db, "masterBooks"));
  const writes: Promise<any>[] = [];
  snap.docs.forEach((bookDoc) => {
    const raw = (bookDoc.data() as any)?.description as string | undefined;
    if (!raw) return;
    checked++;
    const fixed = cleanDescriptionHtml(raw);
    if (fixed && fixed !== raw) {
      writes.push(setDoc(doc(db, "masterBooks", bookDoc.id), { description: fixed, updatedAt: serverTimestamp() }, { merge: true }));
      cleaned++;
    }
  });
  await Promise.all(writes);
  onProgress(100);
  return `${cleaned} résumé(s) nettoyé(s) sur ${checked} vérifié(s).`;
};

export const cleanGenres: Maintenance = async (db, onProgress) => {
  const snap = await getDocs(collection(db, "masterBooks"));
  let cleaned = 0;
  const dedupe = (arr: any): string[] => {
    const list = Array.isArray(arr) ? arr : [];
    const seen = new Set<string>();
    const out: string[] = [];
    list.forEach((v: any) => {
      const t = v?.toString().trim();
      if (t && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); out.push(t); }
    });
    return out;
  };
  for (let i = 0; i < snap.docs.length; i++) {
    const d = snap.docs[i];
    const data = d.data();
    const newGenres = dedupe(data.genres);
    const newTropes = dedupe(data.tropes);
    const newThemes = dedupe(data.themes);
    const changed =
      JSON.stringify(newGenres) !== JSON.stringify(data.genres || []) ||
      JSON.stringify(newTropes) !== JSON.stringify(data.tropes || []) ||
      JSON.stringify(newThemes) !== JSON.stringify(data.themes || []);
    if (changed) {
      await setDoc(doc(db, "masterBooks", d.id), { genres: newGenres, tropes: newTropes, themes: newThemes }, { merge: true });
      cleaned++;
    }
    onProgress(Math.round(((i + 1) / snap.docs.length) * 100));
  }
  return `${cleaned} fiche(s) nettoyée(s).`;
};

export const syncAuthors: Maintenance = async (db, onProgress) => {
  let booksProcessed = 0; let authorsTouched = 0;
  const snap = await getDocs(collection(db, "masterBooks"));
  for (let i = 0; i < snap.docs.length; i++) {
    const bookDoc = snap.docs[i];
    const data = bookDoc.data();
    const authorStr = (data.author || "").toString();
    onProgress(Math.round(((i + 1) / snap.docs.length) * 100));
    if (!authorStr) continue;
    const authorNames = authorStr.split(",").map((s: string) => s.trim()).filter(Boolean);
    for (const authName of authorNames) {
      const authId = authorKey(authName);
      if (!authId) continue;
      try {
        await setDoc(doc(db, "authors", authId), { name: authName, slug: authId, works: arrayUnion(data.title || "Titre inconnu"), bookIds: arrayUnion(bookDoc.id), updatedAt: serverTimestamp() }, { merge: true });
        authorsTouched++;
      } catch (err) {
        console.error("Sync Author Error:", authName, err);
      }
    }
    booksProcessed++;
  }
  return `${booksProcessed} livres parcourus, ${authorsTouched} fiches auteur mises à jour.`;
};
