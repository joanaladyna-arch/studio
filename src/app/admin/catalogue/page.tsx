"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { AuthorEditor } from "@/components/author-editor";
import { BookCover } from "@/components/book-cover";
import { BookDuplicatesManager } from "@/components/book-duplicates-manager";
import { PublisherDedupManager } from "@/components/publisher-dedup-manager";
import { TaxonomyEditor } from "@/components/taxonomy-editor";
import { BookEditorModal } from "@/components/bureau/book-editor-modal";
import { useBureau } from "@/components/bureau/data";
import { GenreCompletion } from "@/components/bureau/genre-completion";
import { Btn, FIELD, Modal, PageHeader, Panel, Pill, ScrollBox, Tabs } from "@/components/bureau/ui";
import { getBookIssues } from "@/lib/book-issues";
import { GENRES_LIST } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";

type Tab = "tous" | "completer" | "doublons" | "genres" | "listes";
type Sort = "lectrices" | "recent" | "titre";

const PAGE = 100;
const NO_GENRE = "Sans genre";

const text = (v: unknown) => (v ?? "").toString();
const genresOf = (b: any): string[] => (Array.isArray(b.genres) ? b.genres : []);

function Cover({ book }: { book: any }) {
  return (
    <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded bg-[#f4ece2]">
      <BookCover src={book.cover} alt={book.title || ""} className="object-cover" />
    </div>
  );
}

export default function CataloguePage() {
  const { role, masterBooks, loadMasterBooks, upsertMasterBook, readers, loadReaders } = useBureau();
  const owner = role === "owner";
  const [tab, setTab] = useState<Tab>("tous");
  const [visited, setVisited] = useState<Set<Tab>>(new Set(["tous"]));
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>(owner ? "lectrices" : "titre");
  const [genre, setGenre] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [editing, setEditing] = useState<any | null>(null);
  const [group, setGroup] = useState<string | null>(null);
  const [authors, setAuthors] = useState(false);

  useEffect(() => {
    loadMasterBooks();
    loadReaders();
  }, [loadMasterBooks, loadReaders]);

  const open = (next: Tab) => {
    // Après des fusions de doublons, on relit le catalogue.
    if (tab === "doublons" && next !== "doublons") loadMasterBooks(true);
    setTab(next);
    setVisited((prev) => new Set(prev).add(next));
  };

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("onglet") as Tab | null;
    if (wanted) {
      setTab(wanted);
      setVisited((prev) => new Set(prev).add(wanted));
    }
  }, []);

  const books = masterBooks || [];

  const allGenres = useMemo(
    () => [...new Set((masterBooks || []).flatMap(genresOf))].sort((a, b) => a.localeCompare(b, "fr")),
    [masterBooks]
  );

  const list = useMemo(() => {
    const q = search.toLowerCase().trim();
    const digits = search.replace(/[-\s]/g, "");
    const filtered = (masterBooks || []).filter((b) => {
      if (genre === NO_GENRE && genresOf(b).length > 0) return false;
      if (genre && genre !== NO_GENRE && !genresOf(b).includes(genre)) return false;
      if (!q) return true;
      return (
        [b.title, b.author, b.publisher].some((v) => text(v).toLowerCase().includes(q)) ||
        (digits.length > 3 && text(b.isbn13 || b.isbn10).includes(digits))
      );
    });
    const stat = (b: any) => readers?.books.get(b.id);
    const recent = (b: any) => stat(b)?.lastAdded || b.updatedAt?.toMillis?.() || 0;
    const byTitle = (a: any, b: any) => text(a.title).localeCompare(text(b.title), "fr");
    return filtered.sort((a, b) => {
      if (sort === "lectrices") return (stat(b)?.count || 0) - (stat(a)?.count || 0) || byTitle(a, b);
      if (sort === "recent") return recent(b) - recent(a) || byTitle(a, b);
      return byTitle(a, b);
    });
  }, [masterBooks, readers, search, sort, genre]);

  const incomplete = useMemo(() => {
    const groups = new Map<string, { book: any; issues: string[] }[]>();
    (masterBooks || []).forEach((book) => {
      const issues = getBookIssues(book);
      if (issues.length === 0) return;
      const key = genresOf(book)[0] || NO_GENRE;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push({ book, issues });
    });
    const rank = (g: string) => (g === NO_GENRE ? -1 : GENRES_LIST.indexOf(g) === -1 ? 999 : GENRES_LIST.indexOf(g));
    return [...groups.entries()].sort((a, b) => rank(a[0]) - rank(b[0]));
  }, [masterBooks]);
  const incompleteCount = incomplete.reduce((sum, [, items]) => sum + items.length, 0);

  const exportFile = () => {
    const headers = ["Titre", "Auteur", "Traducteur", "Editeur", "Annee", "ISBN", "Langue", "Pages", "Description", "Genres", "Tropes", "Themes", "Tome"];
    const join = (v: unknown) => (Array.isArray(v) ? v.join(", ") : "");
    const rows = books.map((b) => [
      text(b.title), text(b.author), text(b.translator), text(b.publisher), text(b.publishedDate), text(b.isbn13 || b.isbn10),
      text(b.language), b.pageCount || "", text(b.description).slice(0, 32000), join(b.genres), join(b.tropes), join(b.themes), text(b.volume),
    ]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws["!cols"] = headers.map(() => ({ wch: 22 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Catalogue");
    XLSX.writeFile(wb, `catalogue-lisoria-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const groupItems = incomplete.find(([name]) => name === group)?.[1] || [];

  return (
    <>
      <PageHeader
        title="Catalogue"
        subtitle={masterBooks ? `${books.length} fiches de livres.` : "Chargement des fiches…"}
        actions={
          <>
            <Btn onClick={exportFile} disabled={books.length === 0}>Exporter</Btn>
            <Btn onClick={() => setAuthors(true)}>Éditer un auteur</Btn>
            <Btn variant="dark" onClick={() => setEditing({ id: null, isNew: true })}>+ Nouvelle fiche</Btn>
          </>
        }
      />
      <Tabs<Tab>
        tabs={[
          { id: "tous", label: "Tous les livres" },
          { id: "completer", label: masterBooks ? `À compléter (${incompleteCount})` : "À compléter" },
          { id: "doublons", label: "Doublons" },
          { id: "genres", label: "Compléter les genres" },
          { id: "listes", label: "Genres, tropes, thèmes" },
        ]}
        value={tab}
        onChange={open}
      />

      {tab === "tous" && (
        <>
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setLimit(PAGE); }}
              placeholder="Titre, auteur, ISBN ou éditeur"
              aria-label="Chercher un livre"
              className={cn(FIELD, "min-w-[220px] flex-1")}
            />
            <select aria-label="Genre" value={genre} onChange={(e) => { setGenre(e.target.value); setLimit(PAGE); }} className={FIELD}>
              <option value="">Tous les genres</option>
              <option>{NO_GENRE}</option>
              {allGenres.map((g) => <option key={g}>{g}</option>)}
            </select>
            <select aria-label="Trier" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={FIELD}>
              {owner && <option value="lectrices">Les plus ajoutés</option>}
              <option value="recent">Les derniers</option>
              <option value="titre">De A à Z</option>
            </select>
          </div>
          <Panel>
            <ScrollBox>
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="sticky top-0 z-10 bg-[#f4ece2]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Livre</th>
                    <th className="px-4 py-3 font-semibold">Éditeur</th>
                    <th className="px-4 py-3 font-semibold">Genres</th>
                    {owner && <th className="px-4 py-3 font-semibold">Chez les lectrices</th>}
                    <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {list.slice(0, limit).map((b) => (
                    <tr key={b.id} className="border-t border-[#efe7dd]">
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-3">
                          <Cover book={b} />
                          <div>
                            <strong className="font-semibold">{b.title || "Sans titre"}</strong>
                            <div className="text-[13px] text-[#5c5148]">{b.author}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2">{b.publisher || <Pill tone="rose">manquant</Pill>}</td>
                      <td className="px-4 py-2">{genresOf(b).join(", ") || <Pill tone="rose">aucun</Pill>}</td>
                      {owner && <td className="px-4 py-2">{readers ? readers.books.get(b.id)?.count || 0 : "…"}</td>}
                      <td className="px-4 py-2 text-right">
                        <Btn onClick={() => setEditing(b)}>Modifier</Btn>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {masterBooks && list.length === 0 && <p className="p-6 text-center italic text-[#5c5148]">Aucun livre trouvé.</p>}
              {list.length > limit && (
                <div className="p-3 text-center">
                  <Btn onClick={() => setLimit((l) => l + PAGE)}>Voir plus ({list.length - limit} restants)</Btn>
                </div>
              )}
            </ScrollBox>
          </Panel>
        </>
      )}

      {tab === "completer" && (
        <Panel>
          {masterBooks && incomplete.length === 0 && <p className="p-6 text-center italic text-[#5c5148]">Toutes les fiches sont complètes.</p>}
          <ScrollBox>
            <ul>
              {incomplete.map(([name, items]) => (
                <li key={name} className="flex flex-wrap items-center gap-4 border-b border-[#efe7dd] px-5 py-3 last:border-0">
                  <strong className="min-w-[180px] flex-1 font-semibold">{name}</strong>
                  <span className="text-[#a8506e]">{items.length} fiche(s)</span>
                  <Btn onClick={() => setGroup(name)}>Voir</Btn>
                </li>
              ))}
            </ul>
          </ScrollBox>
        </Panel>
      )}

      {tab === "doublons" && (
        <>
          <Panel className="p-5">
            <ScrollBox>
              <BookDuplicatesManager />
            </ScrollBox>
          </Panel>
          <Panel className="p-5">
            <PublisherDedupManager />
          </Panel>
        </>
      )}

      {/* Reste monté une fois ouvert : les propositions ne sont pas perdues. */}
      {visited.has("genres") && (
        <div hidden={tab !== "genres"}>
          <GenreCompletion />
        </div>
      )}

      {tab === "listes" && (
        <Panel className="p-5">
          <ScrollBox>
            <TaxonomyEditor />
          </ScrollBox>
        </Panel>
      )}

      <Modal open={!!group && !editing} onClose={() => setGroup(null)} title={`${group} · à compléter`} className="max-w-2xl">
        <ScrollBox className="max-h-[60vh]">
          <ul>
            {groupItems.map(({ book, issues }) => (
              <li key={book.id} className="flex items-center gap-3 border-b border-[#efe7dd] py-2 pr-2 last:border-0">
                <Cover book={book} />
                <div className="min-w-0 flex-1">
                  <strong className="block truncate font-semibold">{book.title}</strong>
                  <span className="block text-[13px] text-[#a8506e]">{issues.join(" · ")}</span>
                </div>
                <Btn onClick={() => setEditing(book)}>Compléter</Btn>
              </li>
            ))}
          </ul>
        </ScrollBox>
      </Modal>

      <BookEditorModal book={editing} onClose={() => setEditing(null)} onSaved={upsertMasterBook} />

      <Modal open={authors} onClose={() => setAuthors(false)} title="Éditer un auteur" className="max-w-2xl">
        {authors && <AuthorEditor onClose={() => setAuthors(false)} />}
      </Modal>
    </>
  );
}
