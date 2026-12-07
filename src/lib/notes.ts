import { cleanBookTitle, cleanAuthorName } from "@/lib/utils";

/**
 * Notes au fil de l'eau : catégories, humeurs, rangement en dossiers et
 * export PDF. Tant qu'un livre n'est pas terminé, ses notes restent « au fil
 * de l'eau » ; dès qu'il passe en Lu (ou DNF), elles forment un dossier.
 */

export type NoteKind = { id: string; label: string; d: string };

const FACE = "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0";
const HEART = "M12 20s-7.5-4.6-7.5-10.2A4.1 4.1 0 0 1 12 7.4a4.1 4.1 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z";
const FROWN = "M8.5 16.5c1-1.3 2.2-2 3.5-2s2.5.7 3.5 2";

export const NOTE_TAGS: NoteKind[] = [
  { id: "citation", label: "Citation", d: "M4 5h16v11H10l-6 4zM9 9v3M13.5 9v3" },
  { id: "réflexion", label: "Réflexion", d: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5.9 1 .9 1.7v.4h5.2v-.4c0-.7.3-1.2.9-1.7A6 6 0 0 0 12 3z" },
  { id: "personnage", label: "Personnage", d: "M8.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M5 20c0-3.9 3.1-6 7-6s7 2.1 7 6" },
  { id: "intrigue", label: "Intrigue", d: "M4.5 10.5a6 6 0 1 0 12 0a6 6 0 1 0-12 0M15 15l5 5" },
  { id: "émotion", label: "Émotion", d: HEART },
  { id: "théorie", label: "Théorie", d: `${FACE}M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01` },
  { id: "plume", label: "Plume", d: "M20 4c-7 0-12 4.5-12 11v1M20 4c0 7-4.5 11-11 11H8M4 20l9-10" },
  { id: "spicy", label: "Spicy", d: "M12 3c1 3.5 6 5.5 6 11a6 6 0 0 1-12 0c0-2.3 1-3.8 2.3-5 .3 1.6 1.1 2.5 2.2 3C10 9 10.5 5.5 12 3z" },
];

/** `legacy` : émoticône enregistrée par les anciennes notes. */
export const NOTE_MOODS: (NoteKind & { legacy?: string })[] = [
  { id: "coup-de-coeur", label: "Coup de cœur", legacy: "😍", d: `${FACE}M8.8 11.5S7 10.4 7 9.2c0-1.1 1.4-1.4 1.8-.4.4-1 1.8-.7 1.8.4 0 1.2-1.8 2.3-1.8 2.3zM15.2 11.5s-1.8-1.1-1.8-2.3c0-1.1 1.4-1.4 1.8-.4.4-1 1.8-.7 1.8.4 0 1.2-1.8 2.3-1.8 2.3zM8 14.5c1 1.7 2.3 2.5 4 2.5s3-.8 4-2.5` },
  { id: "fou-rire", label: "Fou rire", d: `${FACE}M7.5 10l1.5-1.5 1.5 1.5M13.5 10L15 8.5l1.5 1.5M7.5 13.5h9c-.5 2.5-2.3 4-4.5 4s-4-1.5-4.5-4z` },
  { id: "larmes", label: "Larmes", legacy: "😭", d: `${FACE}M9 9.5h.01M15 9.5h.01M9 12v2${FROWN}` },
  { id: "choc", label: "Choc", legacy: "😱", d: `${FACE}M9 9.5h.01M15 9.5h.01M9.8 15.5a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0` },
  { id: "tension", label: "Tension", d: `${FACE}M9 9.5h.01M15 9.5h.01M9.2 13.5h5.6a1.75 1.75 0 0 1 0 3.5H9.2a1.75 1.75 0 0 1 0-3.5zM12 13.5V17` },
  { id: "colere", label: "Colère", legacy: "😤", d: `${FACE}M7.5 8l3 1.5M16.5 8l-3 1.5M9 11.5h.01M15 11.5h.01${FROWN}` },
  { id: "coeur-brise", label: "Cœur brisé", d: `${HEART}M12 7.4l-1.5 3.6 3 2-1.5 3.5` },
  { id: "eblouie", label: "Éblouie", d: "M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8zM18 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" },
];

export const tagOf = (id?: string) => NOTE_TAGS.find((t) => t.id === id);
export const moodOf = (value?: string) => (value ? NOTE_MOODS.find((m) => m.id === value || m.legacy === value) : undefined);

/** Libellé enregistré dans `journal.title` : « Titre — Auteur ». */
export const bookLabel = (b: any) => `${cleanBookTitle(b.title)}${b.author ? " — " + cleanAuthorName(b.author) : ""}`;

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'").replace(/\s+/g, " ").trim().toLowerCase();

const FINISHED = new Set(["read", "reread", "dnf"]);

export type NoteGroup = {
  key: string;
  label: string;
  title: string;
  author: string;
  bookId?: string;
  status?: string;
  finished: boolean;
  entries: any[];
};

export const noteDate = (e: any): Date | null => e?.date?.toDate?.() || null;
export const formatDate = (e: any) => noteDate(e)?.toLocaleDateString("fr-FR") || "Maintenant";

/** Regroupe les notes (déjà triées de la plus récente à la plus ancienne) par livre. */
export function groupNotes(entries: any[], books: any[]): NoteGroup[] {
  const byId = new Map<string, any>();
  const byLabel = new Map<string, any[]>();
  const byTitle = new Map<string, any[]>();
  const push = (map: Map<string, any[]>, key: string, b: any) => {
    const list = map.get(key);
    if (list) list.push(b);
    else map.set(key, [b]);
  };
  books.forEach((b) => {
    byId.set(b.id, b);
    push(byLabel, norm(bookLabel(b)), b);
    push(byTitle, norm(cleanBookTitle(b.title)), b);
  });

  const groups = new Map<string, NoteGroup>();
  entries.forEach((e) => {
    const raw = e.title && e.title !== "Sans titre" ? String(e.title) : "Sans livre";
    const matches: any[] =
      (e.bookId && byId.has(e.bookId) ? [byId.get(e.bookId)] : null) ||
      byLabel.get(norm(raw)) ||
      byTitle.get(norm(raw.split(" — ")[0])) ||
      [];
    // Plusieurs exemplaires du même livre : une relecture en cours l'emporte.
    const book = matches.find((b) => b.status === "progress") || matches.find((b) => FINISHED.has(b.status)) || matches[0];
    const label = book ? bookLabel(book) : raw;
    const key = norm(label);
    let group = groups.get(key);
    if (!group) {
      const cut = label.lastIndexOf(" — ");
      group = {
        key,
        label,
        title: book ? cleanBookTitle(book.title) : cut > 0 ? label.slice(0, cut) : label,
        author: book ? (book.author ? cleanAuthorName(book.author) : "") : cut > 0 ? label.slice(cut + 3) : "",
        bookId: book?.id,
        status: book?.status,
        finished: !!book && FINISHED.has(book.status),
        entries: [],
      };
      groups.set(key, group);
    }
    group.entries.push(e);
  });
  return Array.from(groups.values());
}

// Les polices standard de jsPDF ne connaissent que le jeu WinAnsi : un seul
// caractère hors de ce jeu (émoticône, espace fine…) rendait la ligne illisible.
const pdfSafe = (s: unknown) =>
  String(s || "")
    .normalize("NFC")
    .replace(/[\t  -   　]/g, " ")
    .replace(/[^\n\x20-\x7e\xa1-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/g, "");

export async function exportNotesPdf(groups: NoteGroup[], filename: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new (jsPDF as any)();
  let y = 20;

  const write = (text: string, x: number, step: number) => {
    (doc.splitTextToSize(pdfSafe(text), 190 - x) as string[]).forEach((line) => {
      if (y > 280) { doc.addPage(); y = 20; }
      doc.text(line, x, y);
      y += step;
    });
  };

  const total = groups.reduce((n, g) => n + g.entries.length, 0);
  doc.setFontSize(22); doc.setFont("helvetica", "bold");
  write("Mes notes de lecture", 20, 10);
  doc.setFontSize(9); doc.setFont("helvetica", "normal");
  write(`Lisoria — ${new Date().toLocaleDateString("fr-FR")} — ${total} note${total > 1 ? "s" : ""}`, 20, 15);

  groups.forEach((group) => {
    if (y > 250) { doc.addPage(); y = 20; }
    doc.setFontSize(14); doc.setFont("helvetica", "bold"); doc.setTextColor(40, 30, 20);
    write(group.label, 20, 7);
    y += 3;
    group.entries.forEach((entry) => {
      if (y > 265) { doc.addPage(); y = 20; }
      const meta = [formatDate(entry), tagOf(entry.tag)?.label, moodOf(entry.humeur)?.label].filter(Boolean).join("  ·  ");
      doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(150, 120, 90);
      write(meta, 22, 6);
      doc.setFontSize(10); doc.setFont("helvetica", "italic"); doc.setTextColor(60, 45, 25);
      write(`"${entry.content}"`, 22, 5.5);
      y += 8;
    });
    y += 4;
  });

  doc.save(filename);
}
