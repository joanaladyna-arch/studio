import { NextRequest, NextResponse } from "next/server";
import { requireTeam } from "@/lib/admin-server";
import { getAdminDb } from "@/lib/firebase-admin";
import { fetchWithTimeout, googleBooksUrl } from "@/lib/utils";

/**
 * « Compléter les genres » du Bureau.
 *
 * - action "lookup" : cherche les genres d'un petit paquet de livres sur
 *   Hardcover, puis sur Google Books. Ne modifie rien.
 * - action "apply" : ajoute les genres validés aux fiches du catalogue qui
 *   n'en ont aucun, puis aux livres des bibliothèques liés à ces fiches et
 *   sans genre. Un genre déjà saisi n'est jamais remplacé.
 */
export const maxDuration = 60;

const MAX_LOOKUP = 5;
const MAX_APPLY = 200;

type Book = { id: string; title: string; author?: string; isbn?: string };

const normalize = (s: string) =>
  (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

function sameTitle(candidate: string, reference: string): boolean {
  const words = normalize(reference).split(" ").filter((w) => w.length > 2);
  if (words.length === 0) return normalize(candidate) === normalize(reference);
  const found = words.filter((w) => normalize(candidate).includes(w)).length;
  return found / words.length >= 0.6;
}

async function hardcoverGenres(title: string): Promise<string[]> {
  const token = process.env.HARDCOVER_API_TOKEN;
  if (!token) return [];
  try {
    const res = await fetchWithTimeout(
      "https://api.hardcover.app/v1/graphql",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: token.startsWith("Bearer ") ? token : `Bearer ${token}` },
        body: JSON.stringify({
          query: `query($q: String!) { search(query: $q, query_type: "book", per_page: 1) { results } }`,
          variables: { q: title },
        }),
      },
      8000
    );
    if (!res.ok) return [];
    const hit = (await res.json())?.data?.search?.results?.hits?.[0]?.document;
    if (!hit?.title || !sameTitle(hit.title, title)) return [];
    return Array.isArray(hit.genres) ? hit.genres.filter((g: unknown) => typeof g === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
}

async function googleGenres(book: Book): Promise<{ genres: string[]; quota: boolean }> {
  const isbn = (book.isbn || "").replace(/[^0-9Xx]/g, "");
  const queries = [
    ...(isbn ? [`isbn:${isbn}`] : []),
    `intitle:${book.title}${book.author ? ` inauthor:${book.author}` : ""}`,
  ];
  for (const q of queries) {
    try {
      const res = await fetchWithTimeout(googleBooksUrl({ q, maxResults: 3 }), {}, 8000);
      if (res.status === 429) return { genres: [], quota: true };
      if (!res.ok) continue;
      const items: any[] = (await res.json())?.items || [];
      const hit = items.find((i) => i?.volumeInfo?.categories?.length && sameTitle(i.volumeInfo.title || "", book.title));
      if (hit) return { genres: hit.volumeInfo.categories, quota: false };
    } catch {
      // source suivante
    }
  }
  return { genres: [], quota: false };
}

export async function POST(req: NextRequest) {
  const who = await requireTeam(req, ["catalogue"]);
  if ("error" in who) return who.error;

  const body = await req.json().catch(() => null);

  try {
    if (body?.action === "lookup") {
      const books: Book[] = (Array.isArray(body.books) ? body.books : []).slice(0, MAX_LOOKUP);
      let quota = false;
      const results = await Promise.all(
        books.map(async (book) => {
          const title = (book.title || "").replace(/^\d+\s*[-–:]\s*/u, "").trim();
          if (!title) return { id: book.id, source: "", raw: [] as string[] };
          const fromHardcover = await hardcoverGenres(title);
          if (fromHardcover.length) return { id: book.id, source: "Hardcover", raw: fromHardcover };
          const google = await googleGenres({ ...book, title });
          if (google.quota) quota = true;
          return { id: book.id, source: google.genres.length ? "Google Books" : "", raw: google.genres };
        })
      );
      return NextResponse.json({ results, quota });
    }

    if (body?.action === "apply") {
      const items: { id: string; genres: string[] }[] = (Array.isArray(body.items) ? body.items : [])
        .filter((i: any) => typeof i?.id === "string" && Array.isArray(i.genres))
        .slice(0, MAX_APPLY)
        .map((i: any) => ({ id: i.id, genres: i.genres.filter((g: unknown) => typeof g === "string").slice(0, 3) }))
        .filter((i: { genres: string[] }) => i.genres.length > 0);
      if (items.length === 0) return NextResponse.json({ books: 0, libraries: 0 });

      const db = getAdminDb();
      const wanted = new Map(items.map((i) => [i.id, i.genres]));
      const empty = (v: unknown) => !Array.isArray(v) || v.length === 0;

      let batch = db.batch();
      let pending = 0;
      const flush = async (force = false) => {
        if (pending >= 400 || (force && pending > 0)) {
          await batch.commit();
          batch = db.batch();
          pending = 0;
        }
      };

      let books = 0;
      const snaps = await db.getAll(...items.map((i) => db.collection("masterBooks").doc(i.id)));
      for (const snap of snaps) {
        if (!snap.exists || !empty(snap.data()?.genres)) continue;
        batch.update(snap.ref, { genres: wanted.get(snap.id) });
        books++;
        pending++;
        await flush();
      }

      let libraries = 0;
      const userBooks = await db.collectionGroup("books").get();
      for (const d of userBooks.docs) {
        const genres = wanted.get(d.data()?.masterBookId);
        if (!genres || !empty(d.data()?.genres)) continue;
        batch.update(d.ref, { genres });
        libraries++;
        pending++;
        await flush();
      }
      await flush(true);
      return NextResponse.json({ books, libraries });
    }

    return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
  } catch (err) {
    console.error("[admin/genres]", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
