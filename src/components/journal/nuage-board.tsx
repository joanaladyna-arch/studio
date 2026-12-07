"use client";

import { useRef, useState } from "react";
import { Cloud, FileDown, Loader2, Plus, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { exactKey, type CloudWord } from "@/lib/nuage";

export const CLOUD_COLORS = ["#9c5f2e", "#6d55ae", "#52803f", "#2f7596", "#b8466f", "#c2552c", "#8a6a00", "#a05a2c", "#3a6cb8", "#946200"];

// Les anciennes teintes, trop claires pour être lues, sont foncées à l'affichage.
const DARKER: Record<string, string> = {
  "#C07A40": "#9c5f2e", "#8A72C7": "#6d55ae", "#7BAA6A": "#52803f", "#5496B6": "#2f7596", "#E07098": "#b8466f",
  "#F0845A": "#c2552c", "#F5C400": "#8a6a00", "#B06030": "#a05a2c", "#5B8DD9": "#3a6cb8", "#E8A838": "#946200",
};
const colorOf = (w: CloudWord, i: number) => DARKER[w.color || ""] || w.color || CLOUD_COLORS[i % CLOUD_COLORS.length];

const pill = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-40";
const softPill = cn(pill, "border-[#d9d2c4] bg-white text-primary hover:border-rose/60");

function Info({ label }: { label?: string }) {
  return (
    <span data-nopdf="1" role={label ? "img" : undefined} aria-label={label} title={label} aria-hidden={label ? undefined : true}
      className="inline-block h-4 w-4 shrink-0 rounded-full border-[1.5px] border-[#8a6342] text-center font-headline text-[10px] font-bold italic leading-[13px] text-[#8a6342]">
      i
    </span>
  );
}

const ALREADY = "Ce mot existe déjà dans le nuage";

export function NuageBoard({ words, dark, onAdd, onRemove, onDefine, onRename, onKeep }: {
  words: CloudWord[];
  dark?: boolean;
  /** Ajoute le mot (ou signale qu'il existe) et renvoie l'identifiant à montrer. */
  onAdd: (word: string) => Promise<string | null>;
  onRemove: (w: CloudWord) => void;
  onDefine: (w: CloudWord, text: string | null) => void;
  onRename: (w: CloudWord, word: string) => Promise<string | null>;
  onKeep: (w: CloudWord) => void;
}) {
  const { toast } = useToast();
  const cloudRef = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState("");
  const [adding, setAdding] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [view, setView] = useState<"cloud" | "list">("cloud");
  const [selectedId, setSelectedId] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const [spelling, setSpelling] = useState<string | null>(null);

  const total = words.length;
  // Les premiers mots de la liste sont les plus grands.
  const sizeOf = (i: number) => (total <= 1 ? 32 : Math.round(18 + (1 - i / (total - 1)) * 18));
  const exists = !!input.trim() && words.some((w) => exactKey(w.word) === exactKey(input));
  const index = words.findIndex((w) => w.id === selectedId);
  const current = index >= 0 ? words[index] : null;

  const select = (id: string) => { setSelectedId(id); setDraft(null); setSpelling(null); };

  const rename = async (w: CloudWord, word: string) => {
    const id = await onRename(w, word);
    if (id) select(id);
  };

  const add = async () => {
    if (!input.trim() || adding) return;
    setAdding(true);
    const id = await onAdd(input);
    setAdding(false);
    if (id) { setInput(""); select(id); }
  };

  const exportPDF = async () => {
    const node = cloudRef.current;
    if (!node) return;
    setExporting(true);
    try {
      const { toPng } = await import("html-to-image");
      const { jsPDF } = await import("jspdf");
      const image = await toPng(node, { pixelRatio: 2, filter: (n) => !(n as HTMLElement).dataset?.nopdf });
      const doc = new (jsPDF as any)("landscape", "mm", "a4");
      doc.setFontSize(20); doc.setFont("helvetica", "bold");
      doc.text("Mon Nuage des Mots", 20, 18);
      doc.setFontSize(9); doc.setFont("helvetica", "normal");
      doc.text(`Lisoria — ${new Date().toLocaleDateString("fr-FR")} — ${total} mots`, 20, 27);
      const scale = Math.min(265 / node.offsetWidth, 164 / node.offsetHeight);
      doc.addImage(image, "PNG", 15, 33, node.offsetWidth * scale, node.offsetHeight * scale);
      doc.save("nuage-des-mots-lisoria.pdf");
      toast({ title: "PDF téléchargé ✓" });
    } catch {
      toast({ variant: "destructive", title: "Erreur export PDF" });
    } finally {
      setExporting(false);
    }
  };

  const onBackground = dark ? "text-[#F5F1E8]/80" : "text-primary/70";

  return (
    <div className="space-y-4 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={cn("text-sm font-medium italic", onBackground)}>
          {total > 0 ? `${total} mot${total > 1 ? "s" : ""} — touchez un mot pour sa définition` : "Ajoute les mots qui comptent pour toi"}
        </p>
        <button type="button" onClick={() => { setView("cloud"); setTimeout(exportPDF, 50); }} disabled={exporting || total === 0} className={softPill}>
          <FileDown className="h-4 w-4" /> {exporting ? "Export…" : "PDF"}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()}
          aria-label="Mot à ajouter" placeholder="Ajoute un mot à ton nuage…" maxLength={60}
          className="h-12 min-w-0 flex-[1_1_200px] rounded-2xl border border-[#e4dbd0] bg-white px-4 text-sm italic text-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
        <button type="button" onClick={add} disabled={adding || !input.trim()}
          className="flex h-12 items-center gap-2 rounded-2xl bg-primary px-5 font-headline text-sm italic text-white shadow-md transition-colors hover:bg-primary/90 disabled:opacity-50">
          {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Ajouter
        </button>
      </div>
      {exists && (
        <p role="status" className={cn("flex items-center gap-2 text-[13px]", dark ? "text-[#F5F1E8]" : "text-[#8a6342]")}>
          <Info /> Ce mot existe déjà dans ton nuage.
        </p>
      )}

      {total === 0 ? (
        <div className="glass-card rounded-[2rem] border-dashed border-primary/20 bg-white/20 py-24 text-center">
          <Cloud className="mx-auto mb-6 h-14 w-14 text-primary/20" />
          <p className="italic text-muted-foreground">Commence à ajouter des mots pour construire ton nuage personnel.</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {([["cloud", "Nuage"], ["list", "Liste avec définitions"]] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}
                className={view === id ? cn(pill, "border-primary bg-primary text-primary-foreground") : softPill}>{label}</button>
            ))}
          </div>

          {view === "cloud" ? (
            <div ref={cloudRef} className="glass-card flex min-h-[300px] flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-[2rem] border-none bg-white/80 px-4 py-7 sm:px-8">
              {words.map((w, i) => (
                <button key={w.id} type="button" onClick={() => select(w.id)}
                  className={cn("inline-flex min-h-[44px] items-center gap-1 rounded-2xl border px-2.5 font-headline leading-tight", selectedId === w.id ? "border-[#d6bb9d] bg-white" : "border-transparent")}
                  style={{ color: colorOf(w, i), fontSize: sizeOf(i), fontWeight: i < 3 ? 700 : i < 8 ? 500 : 400, fontStyle: i % 4 === 2 ? "italic" : "normal" }}>
                  <span>{w.word}</span>
                  {w.again && <span data-nopdf="1" className="self-start pt-1"><Info label={ALREADY} /></span>}
                </button>
              ))}
            </div>
          ) : (
            <div className="glass-card divide-y divide-primary/10 border-none bg-white/80 px-5">
              {words.map((w, i) => (
                <button key={w.id} type="button" onClick={() => select(w.id)} className="flex w-full flex-wrap items-baseline gap-x-4 gap-y-1 py-3.5 text-left">
                  <span className="flex flex-[0_0_200px] items-center gap-2 font-headline text-xl" style={{ color: colorOf(w, i) }}>
                    {w.word}{w.again && <Info label={ALREADY} />}
                  </span>
                  {w.def && (
                    <span className="min-w-0 flex-[1_1_240px] whitespace-pre-line text-sm leading-relaxed">
                      {w.nature && !w.mine && <span className="italic text-muted-foreground">{w.nature} — </span>}{w.def}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {current && (
            // Au-dessus de la barre de navigation du bas sur téléphone et tablette.
            <div className="sticky bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] z-30 max-h-[55vh] space-y-2.5 overflow-y-auto rounded-3xl border-2 border-[#e4dbd0] bg-white p-5 text-primary shadow-xl lg:bottom-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="break-words font-headline text-2xl font-bold" style={{ color: colorOf(current, index) }}>{current.word}</h3>
                  {current.nature && !current.mine && <span className="text-[13px] italic text-muted-foreground">{current.nature}</span>}
                  {current.again && <span className="inline-flex items-center gap-1.5 text-xs text-[#8a6342]"><Info />{ALREADY.replace("le nuage", "ton nuage")}</span>}
                </div>
                <button type="button" onClick={() => select("")} aria-label="Fermer la définition" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted">
                  <X className="h-4 w-4" />
                </button>
              </div>

              {spelling !== null && (
                <form onSubmit={(e) => { e.preventDefault(); rename(current, spelling); }} className="flex flex-wrap gap-2">
                  <input value={spelling} onChange={(e) => setSpelling(e.target.value)} aria-label="Orthographe du mot" maxLength={60} autoFocus
                    className="h-11 min-w-0 flex-[1_1_180px] rounded-2xl border border-[#c9c4b8] px-3.5 text-[15px]" />
                  <button type="button" onClick={() => setSpelling(null)} className={softPill}>Annuler</button>
                  <button type="submit" disabled={!spelling.trim()} className={cn(pill, "border-primary bg-primary text-primary-foreground")}>Corriger</button>
                </form>
              )}

              {spelling === null && !current.def && current.suggestion && (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#f4ece2] px-4 py-2 text-sm">
                  <span className="mr-auto py-2">Voulais-tu écrire « <b>{current.suggestion}</b> » ?</span>
                  <button type="button" onClick={() => rename(current, current.suggestion!)} className={cn(pill, "border-primary bg-primary text-primary-foreground")}>Oui, corriger</button>
                  <button type="button" onClick={() => onKeep(current)} className={softPill}>Non, garder</button>
                </div>
              )}

              {draft === null ? (
                current.def && <p className="whitespace-pre-line text-[15px] leading-relaxed">{current.def}</p>
              ) : (
                <div className="space-y-2">
                  <label htmlFor="nuage-definition" className="text-[13px] font-semibold">Ma définition</label>
                  <textarea id="nuage-definition" rows={3} maxLength={400} value={draft} onChange={(e) => setDraft(e.target.value)}
                    className="w-full resize-y rounded-2xl border border-[#c9c4b8] px-3.5 py-3 text-[15px]" />
                  <div className="flex flex-wrap justify-end gap-2">
                    <button type="button" onClick={() => setDraft(null)} className={softPill}>Annuler</button>
                    <button type="button" onClick={() => { onDefine(current, draft); setDraft(null); }} className={cn(pill, "border-primary bg-primary text-primary-foreground")}>Enregistrer</button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                {draft === null && current.def && !current.mine && (
                  <a href={`https://fr.wiktionary.org/wiki/${encodeURIComponent(current.word)}`} target="_blank" rel="noopener noreferrer"
                    className="mr-auto inline-block py-3 text-[13px] font-semibold text-[#8a6342] underline underline-offset-2">
                    Voir sur le Wiktionnaire (CC BY-SA)
                  </a>
                )}
                {draft === null && current.mine && (
                  <span className="mr-auto inline-flex flex-wrap items-center gap-2 text-[13px] font-semibold text-[#8a6342]">
                    Ma définition
                    {current.wiki && <button type="button" onClick={() => onDefine(current, null)} className="min-h-[44px] font-medium text-muted-foreground underline">Revenir au Wiktionnaire</button>}
                  </span>
                )}
                {draft === null && (
                  <button type="button" onClick={() => setDraft(current.def || "")} className={softPill}>
                    {current.def ? "Corriger la définition" : "Écrire ma définition"}
                  </button>
                )}
                {draft === null && spelling === null && (
                  <button type="button" onClick={() => setSpelling(current.word)} className={softPill}>Corriger le mot</button>
                )}
                <button type="button" onClick={() => { onRemove(current); select(""); }} className={cn(softPill, "text-[#8f2f2f]")}>Retirer du nuage</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
