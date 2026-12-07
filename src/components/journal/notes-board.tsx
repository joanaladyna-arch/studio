"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileDown, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { cn, cleanBookTitle } from "@/lib/utils";
import {
  NOTE_TAGS, NOTE_MOODS, bookLabel, exportNotesPdf, formatDate, groupNotes, moodOf, noteDate, tagOf,
  type NoteGroup, type NoteKind,
} from "@/lib/notes";

export type NewNote = { title: string; bookId?: string; content: string; tag: string; humeur: string };

const PREVIEW = 3;
const FOLDER_ICON = "/icons/notes/dossier.svg";

const plural = (n: number) => `${n} note${n > 1 ? "s" : ""}`;
const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function Glyph({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={d} />
    </svg>
  );
}

function ChoiceGrid({ title, items, value, onPick, tone }: { title: string; items: NoteKind[]; value: string; onPick: (v: string) => void; tone: "nuit" | "rose" }) {
  return (
    <div className="min-w-0 flex-[1_1_280px] space-y-2.5">
      <p className="font-headline italic text-base">{title}</p>
      <div className="grid grid-cols-4 gap-1.5">
        {items.map((item) => {
          const on = value === item.id;
          return (
            <button key={item.id} type="button" aria-pressed={on} onClick={() => onPick(on ? "" : item.id)}
              className={cn(
                "flex min-h-[62px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-0.5 py-1.5 text-center text-[11px] font-medium leading-tight transition-colors",
                on
                  ? tone === "nuit" ? "border-primary bg-primary text-primary-foreground" : "border-[#a8506e] bg-[#f1d6de] text-primary"
                  : "border-[#e4dbd0] bg-white text-primary hover:border-rose/60"
              )}>
              <Glyph d={item.d} className={cn("h-5 w-5", tone === "rose" ? (on ? "text-primary" : "text-[#a8506e]") : on ? "text-[#f1d6de]" : "text-[#8a6342]")} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function NoteForm({ books, fixed, onSave }: { books: any[]; fixed?: NoteGroup; onSave: (note: NewNote) => Promise<boolean> }) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tag, setTag] = useState("");
  const [mood, setMood] = useState("");
  const [saving, setSaving] = useState(false);

  // Même liste qu'avant : les lectures en cours puis la PAL.
  const options = useMemo(
    () => books
      .filter((b) => b.status === "progress" || b.status === "pal")
      .sort((a, b) => (a.status === "progress" ? -1 : 1) - (b.status === "progress" ? -1 : 1)),
    [books]
  );

  const save = async () => {
    if (!content.trim() || saving) return;
    setSaving(true);
    const label = fixed ? fixed.label : title;
    const bookId = fixed ? fixed.bookId : options.find((b) => bookLabel(b) === title)?.id;
    const ok = await onSave({ title: label || "Sans titre", bookId, content: content.trim(), tag, humeur: mood });
    setSaving(false);
    if (ok) { setTitle(""); setContent(""); setTag(""); setMood(""); }
  };

  return (
    <div className="glass-card space-y-4 border-none bg-white/70 p-5 sm:p-6">
      {fixed ? (
        <p className="font-headline italic text-2xl">{fixed.title}</p>
      ) : (
        <Select value={title} onValueChange={setTitle}>
          <SelectTrigger aria-label="Livre de la note" className="h-auto min-h-[44px] border-none bg-transparent px-0 font-headline text-2xl italic focus:ring-0 [&>span]:truncate">
            <SelectValue placeholder="Choisir un livre..." />
          </SelectTrigger>
          <SelectContent>
            {options.length > 0 ? (
              options.map((b) => (
                <SelectItem key={b.id} value={bookLabel(b)}>
                  <span className="flex items-center gap-3 italic">
                    <img src={b.status === "progress" ? "/icons/notes/en-cours.svg" : "/icons/notes/pal.svg"}
                      alt={b.status === "progress" ? "En cours" : "Dans la PAL"} className="h-7 w-7 shrink-0" />
                    {cleanBookTitle(b.title)}
                  </span>
                </SelectItem>
              ))
            ) : (
              <div className="px-2 py-3 text-center text-sm italic opacity-50">Aucun livre en cours ou en PAL.</div>
            )}
          </SelectContent>
        </Select>
      )}
      <p className="text-sm italic text-muted-foreground">Partagez votre réflexion du moment.</p>
      <Textarea aria-label="Texte de la note" placeholder="Quelles émotions ce passage a-t-il éveillé en vous ?"
        className="min-h-[140px] resize-none rounded-3xl border-none bg-white/80 p-5 italic shadow-inner"
        value={content} onChange={(e) => setContent(e.target.value)} />
      <div className="flex flex-wrap gap-5">
        <ChoiceGrid title="Catégorie" items={NOTE_TAGS} value={tag} onPick={setTag} tone="nuit" />
        <ChoiceGrid title="Humeur" items={NOTE_MOODS} value={mood} onPick={setMood} tone="rose" />
      </div>
      <Button onClick={save} disabled={!content.trim() || saving}
        className="h-14 w-full rounded-2xl bg-primary font-headline text-xl italic shadow-xl shadow-primary/20 hover:bg-primary/90">
        <Save className="mr-3 h-5 w-5" /> Enregistrer la note
      </Button>
    </div>
  );
}

function NoteRow({ entry, onDelete, withDate }: { entry: any; onDelete: (id: string) => void; withDate?: boolean }) {
  const tag = tagOf(entry.tag);
  const mood = moodOf(entry.humeur);
  return (
    <div className="flex items-start gap-3 py-4">
      <div className="min-w-0 flex-1 space-y-2">
        <p className="whitespace-pre-line break-words font-headline text-[17px] italic leading-relaxed">{entry.content}</p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {withDate && <span>{formatDate(entry)}</span>}
          {tag && <span className="inline-flex items-center gap-1 rounded-full bg-[#f4ece2] px-2.5 py-1 font-semibold text-[#8a6342]"><Glyph d={tag.d} className="h-3.5 w-3.5" />{tag.label}</span>}
          {mood && <span className="inline-flex items-center gap-1 rounded-full bg-[#f1d6de] px-2.5 py-1 font-semibold text-primary"><Glyph d={mood.d} className="h-3.5 w-3.5" />{mood.label}</span>}
        </div>
      </div>
      <button type="button" onClick={() => onDelete(entry.id)} aria-label="Supprimer cette note"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground/70 transition-colors hover:bg-red-50 hover:text-destructive">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

const pill = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors";
const softPill = cn(pill, "border-[#d9d2c4] bg-white text-primary hover:border-rose/60");
const sectionTitle = "border-b border-primary/10 pb-2 text-xs font-semibold uppercase tracking-widest";

export function NotesBoard({ entries, books, loading, dark, onSave, onDelete }: {
  entries: any[];
  books: any[];
  loading?: boolean;
  dark?: boolean;
  onSave: (note: NewNote) => Promise<boolean>;
  onDelete: (id: string) => void;
}) {
  const { toast } = useToast();
  const [openKey, setOpenKey] = useState("");
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"recent" | "alpha">("recent");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);

  const groups = useMemo(() => groupNotes(entries, books), [entries, books]);
  const loose = groups.filter((g) => !g.finished);
  const folders = groups.filter((g) => g.finished);
  const looseCount = loose.reduce((n, g) => n + g.entries.length, 0);
  const current = folders.find((g) => g.key === openKey);

  const shownFolders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = folders.filter((g) => g.label.toLowerCase().includes(q));
    return sort === "alpha" ? [...list].sort((a, b) => a.title.localeCompare(b.title, "fr")) : list;
  }, [folders, search, sort]);

  const pdf = async (list: NoteGroup[], filename: string) => {
    if (list.length === 0) { toast({ title: "Aucune note à exporter" }); return; }
    setExporting(true);
    try {
      await exportNotesPdf(list, filename);
      toast({ title: "PDF téléchargé ✓" });
    } catch {
      toast({ variant: "destructive", title: "Erreur export PDF" });
    } finally {
      setExporting(false);
    }
  };

  const open = (key: string) => { setOpenKey(key); setFilter(""); setAdding(false); window.scrollTo({ top: 0 }); };
  const onBackground = dark ? "text-[#F5F1E8]/80" : "text-primary/70";
  const onBackgroundTitle = dark ? "text-[#F5F1E8]" : "text-copper";

  if (loading) return <p className={cn("py-16 text-center italic", onBackground)}>Ouverture de vos notes…</p>;

  if (current) {
    const shown = current.entries.filter((e) => !filter || e.tag === filter);
    const days: { date: string; notes: any[] }[] = [];
    shown.forEach((e) => {
      const date = noteDate(e)?.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) || "Maintenant";
      const last = days[days.length - 1];
      if (last?.date === date) last.notes.push(e);
      else days.push({ date, notes: [e] });
    });
    const present = NOTE_TAGS.filter((t) => current.entries.some((e) => e.tag === t.id));

    return (
      <div className="space-y-6 pb-20">
        <button type="button" onClick={() => open("")} className={softPill}><ArrowLeft className="h-4 w-4" /> Retour aux notes</button>
        <div className="glass-card flex flex-wrap items-center gap-5 border-none bg-white/70 p-5">
          <img src={FOLDER_ICON} alt="" className="h-[72px] w-[72px]" />
          <div className="min-w-0 flex-[1_1_220px] space-y-1">
            <h2 className="font-headline text-2xl italic leading-tight sm:text-3xl">{current.title}</h2>
            {current.author && <p className="text-sm text-muted-foreground">{current.author}</p>}
            <p className="text-xs text-muted-foreground">{plural(current.entries.length)}, dernière le {formatDate(current.entries[0])}</p>
            <span className="inline-block rounded-full bg-[#e3f0e8] px-3 py-1 text-xs font-semibold text-[#1f5139]">
              {current.status === "dnf" ? "Lecture abandonnée" : "Lecture terminée"}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setAdding((v) => !v)} className={cn(pill, "border-primary bg-primary text-primary-foreground")}>
              {adding ? "Fermer" : "Ajouter une note"}
            </button>
            {current.bookId && <Link href={`/book/${current.bookId}`} className={softPill}>Écrire mon avis</Link>}
            <button type="button" disabled={exporting} onClick={() => pdf([current], `notes-${slug(current.title) || "livre"}.pdf`)} className={softPill}>
              <FileDown className="h-4 w-4" /> PDF de ce livre
            </button>
          </div>
        </div>

        {adding && <NoteForm books={books} fixed={current} onSave={async (n) => { const ok = await onSave(n); if (ok) setAdding(false); return ok; }} />}

        {present.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {[{ id: "", label: "Toutes" }, ...present].map((t) => (
              <button key={t.id} type="button" aria-pressed={filter === t.id} onClick={() => setFilter(t.id)}
                className={filter === t.id ? cn(pill, "border-primary bg-primary text-primary-foreground") : softPill}>
                {t.label}
              </button>
            ))}
          </div>
        )}

        {days.map((day) => (
          <div key={day.date} className="flex flex-wrap items-start gap-x-6 gap-y-2">
            <h3 className={cn("w-32 shrink-0 pt-4 text-xs font-semibold uppercase tracking-widest", onBackgroundTitle)}>{day.date}</h3>
            <div className="glass-card min-w-0 flex-[1_1_260px] divide-y divide-primary/10 border-none bg-white/70 px-5">
              {day.notes.map((e) => <NoteRow key={e.id} entry={e} onDelete={onDelete} />)}
            </div>
          </div>
        ))}
        {days.length === 0 && <p className={cn("text-center italic", onBackground)}>Aucune note de cette catégorie dans ce dossier.</p>}
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={cn("text-sm font-medium italic", onBackground)}>
          {plural(looseCount)} au fil de l'eau, {folders.length} dossier{folders.length > 1 ? "s" : ""}
        </p>
        <button type="button" disabled={exporting || entries.length === 0} onClick={() => pdf(groups, "mes-notes-de-lecture.pdf")} className={cn(softPill, "disabled:opacity-40")}>
          <FileDown className="h-4 w-4" /> {exporting ? "Export…" : "PDF de tout"}
        </button>
      </div>

      <NoteForm books={books} onSave={onSave} />

      <section className="space-y-3">
        <h2 className={cn(sectionTitle, onBackgroundTitle)}>Lectures en cours : pas encore de dossier</h2>
        {loose.map((group) => {
          const all = expanded.includes(group.key);
          const shown = all ? group.entries : group.entries.slice(0, PREVIEW);
          const rest = group.entries.length - PREVIEW;
          return (
            <div key={group.key} className="glass-card border-none bg-white/70 px-5 pb-2 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-headline text-xl italic">{group.title}</h3>
                  <p className="text-xs text-muted-foreground">{[group.author, plural(group.entries.length)].filter(Boolean).join(" · ")}</p>
                </div>
                {group.bookId && ["progress", "pause", "pal"].includes(group.status || "") && (
                  <Link href={`/book/${group.bookId}`} className={cn(pill, "border-[#2f6b4f] bg-white text-[#1f5139]")}>Terminé ? Ouvrir la fiche</Link>
                )}
              </div>
              <div className="mt-2 divide-y divide-primary/10 border-t border-primary/10">
                {shown.map((e) => <NoteRow key={e.id} entry={e} onDelete={onDelete} withDate />)}
              </div>
              {rest > 0 && (
                <button type="button" onClick={() => setExpanded((v) => (all ? v.filter((k) => k !== group.key) : [...v, group.key]))}
                  className="min-h-[44px] w-full border-t border-primary/10 text-sm font-semibold text-copper hover:text-primary">
                  {all ? "Replier" : `Voir ${rest > 1 ? `les ${rest} autres notes` : "l'autre note"}`}
                </button>
              )}
            </div>
          );
        })}
        {loose.length === 0 && <p className={cn("text-sm italic", onBackground)}>Aucune note en attente : tout est rangé.</p>}
      </section>

      <section className="space-y-3">
        <h2 className={cn(sectionTitle, onBackgroundTitle)}>Mes dossiers : livres terminés</h2>
        {folders.length === 0 ? (
          <p className={cn("text-sm italic", onBackground)}>Un dossier apparaît ici dès qu'un livre qui a des notes passe en « Lu » ou « DNF ».</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Chercher un livre ou un auteur" placeholder="Chercher un livre ou un auteur"
                className="min-h-[44px] min-w-0 flex-[1_1_240px] rounded-full border border-[#d9d2c4] bg-white px-4 text-sm text-primary" />
              {([["recent", "Récents"], ["alpha", "De A à Z"]] as const).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={sort === id} onClick={() => setSort(id)}
                  className={sort === id ? cn(pill, "border-primary bg-primary text-primary-foreground") : softPill}>{label}</button>
              ))}
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2.5">
              {shownFolders.map((group) => (
                <button key={group.key} type="button" onClick={() => open(group.key)} title={`Dernière note : ${formatDate(group.entries[0])}`}
                  className="flex flex-col items-center gap-1 rounded-2xl border border-[#e4dbd0] bg-white/80 px-1.5 py-2.5 text-center text-primary transition-colors hover:border-rose/60">
                  <span className="relative block h-[52px] w-[52px]">
                    <img src={FOLDER_ICON} alt="" className="h-[52px] w-[52px]" />
                    <span className="absolute -right-2.5 top-0 h-5 min-w-5 rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-5 text-primary-foreground">{group.entries.length}</span>
                  </span>
                  <span className="font-headline text-[13px] italic leading-tight">{group.title}</span>
                  <span className="text-[11px] leading-snug text-muted-foreground">{group.author}</span>
                </button>
              ))}
            </div>
            {shownFolders.length === 0 && <p className={cn("text-center text-sm italic", onBackground)}>Aucun dossier ne correspond à cette recherche.</p>}
          </>
        )}
      </section>
    </div>
  );
}
