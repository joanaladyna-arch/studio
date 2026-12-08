"use client";

import { useEffect, useMemo, useState } from "react";
import { FieldPath, arrayRemove, arrayUnion, deleteField, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { useFirestore, useUser } from "@/firebase";
import { useTaxonomy } from "@/hooks/use-taxonomy";
import { useToast } from "@/hooks/use-toast";
import { useBureau } from "@/components/bureau/data";
import { Btn, ConfirmModal, FIELD, Modal, Panel, Pill, ScrollBox } from "@/components/bureau/ui";
import { IGNORE, closestGenre, genreKey, matchGenres } from "@/lib/genre-match";
import { GENRES_LIST } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";

/**
 * Cherche les genres des fiches qui n'en ont pas, les traduit vers ceux de
 * Lisoria et les propose. Rien n'est écrit sans validation, et un genre
 * inconnu n'entre dans l'application que si tu le décides.
 */

const BATCH = 50;
const CHUNK = 5;

type Found = { source: string; raw: string[] };
type Decision = { label: string; to: string };

export function GenreCompletion() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const { genres } = useTaxonomy();
  const { masterBooks, upsertMasterBook } = useBureau();

  const [found, setFound] = useState<Record<string, Found>>({});
  const [edits, setEdits] = useState<Record<string, string[]>>({});
  const [unchecked, setUnchecked] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [message, setMessage] = useState("");
  const [asking, setAsking] = useState(false);
  const [applying, setApplying] = useState(false);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [adding, setAdding] = useState<{ label: string; name: string } | null>(null);

  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      doc(db, "config", "genreAliases"),
      (snap) => setDecisions((snap.data()?.decisions as Record<string, Decision>) || {}),
      (err) => console.error("Genre Aliases Error:", err)
    );
  }, [db]);

  const missing = useMemo(
    () => (masterBooks || []).filter((b) => (!Array.isArray(b.genres) || b.genres.length === 0) && (b.title || "").trim()),
    [masterBooks]
  );
  const remaining = missing.filter((b) => !found[b.id]);

  const mapping = Object.fromEntries(Object.entries(decisions).map(([key, d]) => [key, d.to]));

  const rows = missing
    .filter((b) => found[b.id])
    .map((book) => {
      const { source, raw } = found[book.id];
      const { matched, unknown } = matchGenres(raw, genres, mapping);
      return { book, source, unknown, proposal: edits[book.id] ?? matched };
    });
  const withProposal = rows.filter((r) => r.proposal.length > 0);
  const selected = withProposal.filter((r) => !unchecked.has(r.book.id)).slice(0, 200);
  const without = rows.filter((r) => r.proposal.length === 0 && r.unknown.length === 0).length;

  const toDecide = new Map<string, { label: string; count: number }>();
  rows.forEach((r) =>
    r.unknown.forEach((label) => {
      const key = genreKey(label);
      const entry = toDecide.get(key) || { label, count: 0 };
      entry.count++;
      toDecide.set(key, entry);
    })
  );
  const pendingLabels = [...toDecide.entries()].sort((a, b) => b[1].count - a[1].count);

  const api = async (body: unknown) => {
    const token = await user!.getIdToken();
    const res = await fetch("/api/admin/genres", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
    return data;
  };

  const analyse = async () => {
    if (!user) return;
    const books = remaining.slice(0, BATCH);
    setMessage("");
    setProgress({ done: 0, total: books.length });
    try {
      for (let i = 0; i < books.length; i += CHUNK) {
        const chunk = books.slice(i, i + CHUNK);
        const data = await api({
          action: "lookup",
          books: chunk.map((b) => ({ id: b.id, title: b.title, author: b.author || "", isbn: b.isbn13 || b.isbn10 || "" })),
        });
        // Quota atteint : les livres restés sans réponse seront retentés plus tard.
        const answered = (data.results || []).filter((r: Found) => !data.quota || r.raw.length > 0);
        setFound((prev) => ({ ...prev, ...Object.fromEntries(answered.map((r: Found & { id: string }) => [r.id, r])) }));
        setProgress({ done: Math.min(i + CHUNK, books.length), total: books.length });
        if (data.quota) {
          setMessage("Le quota gratuit de Google Books est atteint pour aujourd'hui. Reprends demain.");
          break;
        }
      }
    } catch (err) {
      console.error("Genre Lookup Error:", err);
      setMessage(`Recherche interrompue : ${(err as Error).message}`);
    } finally {
      setProgress(null);
    }
  };

  const apply = async () => {
    const items = selected.map((r) => ({ id: r.book.id, genres: r.proposal }));
    setApplying(true);
    try {
      const data = await api({ action: "apply", items });
      items.forEach((i) => upsertMasterBook({ id: i.id, genres: i.genres }));
      toast({ title: "Genres ajoutés", description: `${data.books} fiche(s) et ${data.libraries} livre(s) de bibliothèque.` });
      setMessage(`${data.books} fiche(s) complétée(s), ${data.libraries} livre(s) mis à jour dans les bibliothèques.`);
    } catch (err) {
      console.error("Genre Apply Error:", err);
      toast({ variant: "destructive", title: "Rien n'a été ajouté", description: (err as Error).message });
    } finally {
      setApplying(false);
    }
  };

  const decide = async (label: string, to: string) => {
    if (!db) return;
    try {
      await setDoc(doc(db, "config", "genreAliases"), { decisions: { [genreKey(label)]: { label, to } } }, { merge: true });
    } catch (err) {
      console.error("Genre Decision Error:", err);
      toast({ variant: "destructive", title: "Choix non enregistré", description: "Les règles Firebase l'autorisent-elles ?" });
    }
  };

  const forget = async (key: string) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, "config", "genreAliases"), new FieldPath("decisions", key), deleteField());
    } catch (err) {
      console.error("Genre Forget Error:", err);
      toast({ variant: "destructive", title: "Erreur" });
    }
  };

  /** Orthographe officielle si ce genre existe déjà (même masqué). */
  const existing = (name: string) => [...genres, ...GENRES_LIST].find((g) => genreKey(g) === genreKey(name));

  const addGenre = async () => {
    if (!db || !adding) return;
    const typed = adding.name.trim();
    if (!typed) return;
    const name = existing(typed) || typed;
    try {
      const ref = doc(db, "config", "taxonomy");
      if (!genres.includes(name)) {
        if (!GENRES_LIST.includes(name)) {
          await setDoc(ref, { addedGenres: arrayUnion(name), updatedAt: serverTimestamp() }, { merge: true });
        }
        await setDoc(ref, { hiddenGenres: arrayRemove(name) }, { merge: true });
      }
      await decide(adding.label, name);
      setAdding(null);
    } catch (err) {
      console.error("Add Genre Error:", err);
      toast({ variant: "destructive", title: "Genre non ajouté" });
    }
  };

  const setGenres = (id: string, next: string[]) => setEdits((prev) => ({ ...prev, [id]: next }));

  if (!masterBooks) return <p className="italic text-[#5c5148]">Chargement du catalogue…</p>;

  return (
    <div className="space-y-4">
      <Panel className="flex flex-wrap items-center gap-4 p-5">
        <div className="min-w-[220px] flex-1">
          <strong className="font-semibold">{missing.length} livre(s) sans genre</strong>
          <p className="text-sm text-[#5c5148]">
            Recherche sur Hardcover puis Google Books, par paquets de {BATCH}. Un genre déjà saisi n'est jamais remplacé.
          </p>
        </div>
        <Btn variant="dark" onClick={analyse} disabled={!!progress || remaining.length === 0}>
          {progress
            ? `Recherche… ${progress.done}/${progress.total}`
            : remaining.length === 0
              ? "Tout est analysé"
              : `Analyser les ${Math.min(BATCH, remaining.length)} suivants`}
        </Btn>
        {message && <p role="status" className="w-full text-sm text-[#7a5436]">{message}</p>}
      </Panel>

      {pendingLabels.length > 0 && (
        <Panel>
          <h2 className="border-b border-[#efe7dd] px-5 py-3 font-headline text-xl">Genres à décider ({pendingLabels.length})</h2>
          <ScrollBox className="max-h-[320px]">
            <ul>
              {pendingLabels.map(([key, { label, count }]) => {
                const near = closestGenre(label, genres);
                return (
                  <li key={key} className="flex flex-wrap items-center gap-2 border-b border-[#efe7dd] px-5 py-3 last:border-0">
                    <span className="min-w-[180px] flex-1">
                      <strong className="font-semibold">{label}</strong>{" "}
                      <span className="text-[13px] text-[#5c5148]">· {count} livre(s)</span>
                      {near && (
                        <button type="button" onClick={() => decide(label, near)} className="ml-2 min-h-11 text-[13px] text-[#a8506e] underline">
                          Voulais-tu dire « {near} » ?
                        </button>
                      )}
                    </span>
                    <Btn onClick={() => setAdding({ label, name: label })}>Ajouter</Btn>
                    <select
                      aria-label={`« ${label} » est le même genre que`}
                      value=""
                      onChange={(e) => e.target.value && decide(label, e.target.value)}
                      className={FIELD}
                    >
                      <option value="">C'est le même que…</option>
                      {[...genres].sort((a, b) => a.localeCompare(b, "fr")).map((g) => <option key={g}>{g}</option>)}
                    </select>
                    <Btn onClick={() => decide(label, IGNORE)}>Ignorer</Btn>
                  </li>
                );
              })}
            </ul>
          </ScrollBox>
        </Panel>
      )}

      {rows.length > 0 && (
        <Panel>
          <div className="flex flex-wrap items-center gap-3 border-b border-[#efe7dd] px-5 py-3">
            <h2 className="flex-1 font-headline text-xl">Propositions ({withProposal.length})</h2>
            {without > 0 && <span className="text-[13px] text-[#5c5148]">{without} livre(s) sans résultat</span>}
            <Btn variant="dark" onClick={() => setAsking(true)} disabled={applying || selected.length === 0}>
              {applying ? "Ajout…" : `Appliquer la sélection (${selected.length})`}
            </Btn>
          </div>
          <ScrollBox className="max-h-[480px]">
            <ul>
              {withProposal.map(({ book, source, proposal }) => (
                <li key={book.id} className="flex flex-wrap items-center gap-3 border-b border-[#efe7dd] px-5 py-3 last:border-0">
                  <label className="flex min-h-11 min-w-[220px] flex-1 items-center gap-3">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-[#8a6342]"
                      checked={!unchecked.has(book.id)}
                      onChange={() =>
                        setUnchecked((prev) => {
                          const next = new Set(prev);
                          if (next.has(book.id)) next.delete(book.id);
                          else next.add(book.id);
                          return next;
                        })
                      }
                    />
                    <span>
                      <strong className="font-semibold">{book.title}</strong>
                      <span className="block text-[13px] text-[#5c5148]">{book.author}</span>
                    </span>
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {proposal.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGenres(book.id, proposal.filter((x) => x !== g))}
                        aria-label={`Retirer ${g}`}
                        className="min-h-9 rounded-md bg-[#f4ece2] px-2.5 text-[13px]"
                      >
                        {g} ✕
                      </button>
                    ))}
                    {proposal.length < 3 && (
                      <select
                        aria-label={`Ajouter un genre à ${book.title}`}
                        value=""
                        onChange={(e) => e.target.value && setGenres(book.id, [...proposal, e.target.value])}
                        className={cn(FIELD, "w-14")}
                      >
                        <option value="">+</option>
                        {genres.filter((g) => !proposal.includes(g)).map((g) => <option key={g}>{g}</option>)}
                      </select>
                    )}
                  </div>
                  {source && <Pill>{source}</Pill>}
                </li>
              ))}
            </ul>
          </ScrollBox>
        </Panel>
      )}

      {Object.keys(decisions).length > 0 && (
        <Panel>
          <h2 className="border-b border-[#efe7dd] px-5 py-3 font-headline text-xl">Tes choix mémorisés</h2>
          <ScrollBox className="max-h-[260px]">
            <ul>
              {Object.entries(decisions).map(([key, d]) => (
                <li key={key} className="flex flex-wrap items-center gap-3 border-b border-[#efe7dd] px-5 py-2 last:border-0">
                  <span className="flex-1 text-sm">
                    {d.label} → <strong className="font-semibold">{d.to === IGNORE ? "ignoré" : d.to}</strong>
                  </span>
                  <Btn onClick={() => forget(key)}>Oublier</Btn>
                </li>
              ))}
            </ul>
          </ScrollBox>
        </Panel>
      )}

      <Modal
        open={!!adding}
        onClose={() => setAdding(null)}
        title="Ajouter un genre"
        description="Vérifie l'orthographe et traduis-le si besoin : il sera proposé partout dans l'application."
        className="max-w-md"
      >
        <input
          value={adding?.name || ""}
          onChange={(e) => setAdding((prev) => prev && { ...prev, name: e.target.value })}
          aria-label="Nom du genre"
          className={cn(FIELD, "w-full")}
        />
        {adding && existing(adding.name.trim()) && (
          <p className="text-sm text-[#7d3450]">
            « {existing(adding.name.trim())} » existe déjà : « {adding.label} » y sera rattaché, sans doublon.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Btn onClick={() => setAdding(null)}>Annuler</Btn>
          <Btn variant="dark" onClick={addGenre} disabled={!adding?.name.trim()}>Enregistrer</Btn>
        </div>
      </Modal>

      <ConfirmModal
        open={asking}
        onClose={() => setAsking(false)}
        onConfirm={apply}
        title={`Ajouter les genres à ${selected.length} livre(s) ?`}
        description="Les fiches du catalogue et les livres des lectrices qui n'ont aucun genre seront complétés."
        confirmLabel="Ajouter"
      />
    </div>
  );
}
