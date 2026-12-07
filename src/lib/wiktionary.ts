/**
 * Lecture d'une courte définition dans le Wiktionnaire français (CC BY-SA).
 * Côté serveur uniquement : l'adresse IP des lectrices n'est jamais transmise.
 */

export type Definition = { nature: string; text: string };

const API = "https://fr.wiktionary.org/w/api.php";
const POS = /^(Adjectif|Nom|Verbe|Adverbe|Interjection|Pronom|Préposition|Conjonction|Locution|Forme|Participe|Onomatopée)/;
// « Féminin singulier de kafkaïen. », « Pluriel de livre. », « … du verbe lire. »
const FORM_OF = /^((?:Masculin |Féminin )?(?:singulier|pluriel)?|[^.]*?du verbe)[^.]*?\b(?:de|du verbe)\s+([\p{L}’'-]+)\.?$/iu;

const decode = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

const clean = (html: string) =>
  decode(html.replace(/<(style|sup)\b[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, ""))
    .replace(/\[\d+\]/g, "")
    .replace(/#[0-9A-F]{6}\b/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Premiers sens de la première liste : les exemples et sous-sens imbriqués sont ignorés. */
function topItems(html: string, max: number): string[] {
  const tags = /<(\/?)(ol|ul|dl|li)\b[^>]*>/g;
  const items: string[] = [];
  let depth = 0; // listes ouvertes
  let current = "";
  let from = 0;
  let inItem = false;
  let m: RegExpExecArray | null;
  while ((m = tags.exec(html))) {
    const [tag, closing, name] = m;
    if (inItem && depth === 1) current += html.slice(from, m.index);
    from = m.index + tag.length;
    if (name !== "li") {
      depth += closing ? -1 : 1;
      if (closing && depth === 0) break;
    } else if (depth === 1) {
      if (!closing) { inItem = true; current = ""; }
      else {
        inItem = false;
        const text = clean(current);
        if (text) items.push(text);
        if (items.length >= max) break;
      }
    }
  }
  return items;
}

/** Extrait la nature et les deux premiers sens de la section française d'une page. */
export function parseWiktionary(html: string): { nature: string; senses: string[] } | null {
  const start = html.indexOf('<h2 id="Français"');
  if (start < 0) return null;
  const next = html.indexOf("<h2 ", start + 4);
  const section = html.slice(start, next < 0 ? undefined : next);

  const headings = /<h[34] id="([^"]+)"/g;
  let h: RegExpExecArray | null;
  while ((h = headings.exec(section))) {
    const id = decode(h[1]).replace(/_\d+$/, "").replace(/_/g, " ");
    if (!POS.test(id)) continue;
    const list = section.indexOf("<ol", h.index);
    if (list < 0) continue;
    const senses = topItems(section.slice(list), 2);
    if (senses.length) return { nature: id.toLowerCase(), senses };
  }
  return null;
}

async function page(word: string): Promise<{ nature: string; senses: string[] } | null> {
  const url = `${API}?${new URLSearchParams({
    action: "parse", page: word, prop: "text", format: "json", formatversion: "2",
    redirects: "1", disableeditsection: "1", disabletoc: "1", disablelimitreport: "1",
  })}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "LisoriaBot/1.0 (https://www.lisoria-app.com)" },
    signal: AbortSignal.timeout(8000),
    next: { revalidate: 86400 },
  } as RequestInit);
  if (!res.ok) throw new Error(`Wiktionnaire HTTP ${res.status}`);
  const data = await res.json();
  if (data?.error?.code === "missingtitle") return null;
  if (!data?.parse?.text) throw new Error("Réponse Wiktionnaire inattendue");
  return parseWiktionary(data.parse.text);
}

const short = (s: string) => (s.length <= 200 ? s : `${s.slice(0, s.lastIndexOf(" ", 197))}…`);

/** `null` : le mot n'a pas de définition française. Lève une erreur si le Wiktionnaire ne répond pas. */
export async function lookup(word: string): Promise<Definition | null> {
  const typographic = word.replace(/'/g, "’");
  let found = await page(word);
  if (!found && typographic !== word) found = await page(typographic);
  if (!found) return null;

  // Un féminin ou un pluriel renvoie vers le mot de base : on montre son sens.
  const form = found.nature.startsWith("forme") ? FORM_OF.exec(found.senses[0]) : null;
  if (form && form[2].toLowerCase() !== word) {
    const base = await page(form[2]);
    if (base) {
      const kind = /^[^.]*du verbe/i.test(found.senses[0]) ? "forme du verbe" : form[1].trim().toLowerCase() || "forme";
      return { nature: `${base.nature}, ${kind} de « ${form[2]} »`, text: base.senses.map(short).join("\n") };
    }
  }
  return { nature: found.nature, text: found.senses.map(short).join("\n") };
}

const bare = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Nombre de lettres à changer pour passer d'un mot à l'autre, accents mis à part. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** Orthographe proche d'un mot introuvable (« venale » → « vénale »), ou `null`. */
export async function suggest(word: string): Promise<string | null> {
  const url = `${API}?${new URLSearchParams({ action: "opensearch", search: word, limit: "8", namespace: "0", profile: "fuzzy", format: "json" })}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "LisoriaBot/1.0 (https://www.lisoria-app.com)" },
    signal: AbortSignal.timeout(8000),
    next: { revalidate: 86400 },
  } as RequestInit);
  if (!res.ok) return null;
  const titles: string[] = (await res.json())?.[1] || [];
  const close = titles
    .map((title) => ({ title, d: distance(bare(word), bare(title)) }))
    .filter((c) => c.title !== word && c.title === c.title.toLowerCase() && c.d <= (word.length > 5 ? 2 : 1))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  // On ne propose qu'un mot qui existe bien en français.
  for (const c of close) {
    if (await page(c.title)) return c.title;
  }
  return null;
}
