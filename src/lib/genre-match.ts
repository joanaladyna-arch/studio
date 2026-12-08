/**
 * Traduit les genres venus de Hardcover / Google Books vers les genres de
 * Lisoria, sans jamais créer de variante mal orthographiée :
 *  - majuscules, accents, tirets, espaces et pluriels sont ignorés ;
 *  - un petit dictionnaire traduit les libellés anglais courants ;
 *  - une orthographe seulement proche est PROPOSÉE, jamais fusionnée seule
 *    (« Fantasy » et « Fantastique » sont deux genres différents).
 */

/** Valeur enregistrée quand l'administratrice choisit « Ignorer ». */
export const IGNORE = "__ignore__";

export function genreKey(value: string): string {
  return (value || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9+]+/g, " ")
    .trim()
    .split(" ")
    .map((w) => (w.length > 3 ? w.replace(/s$/, "") : w))
    .join("");
}

// Libellés trop larges pour dire quelque chose : ignorés sans rien demander.
const TOO_BROAD = new Set(
  ["Fiction", "General", "Literature", "Literary", "Books", "Novel", "Roman", "Romans", "Adult", "Adult Fiction", "Audiobook", "Ebook", "Fiction générale"].map(genreKey)
);

const TRANSLATIONS: Record<string, string[]> = {
  "Romance": ["Romance contemporaine"],
  "Contemporary Romance": ["Romance contemporaine"],
  "Romance / Contemporary": ["Romance contemporaine"],
  "Dark Romance": ["Dark romance"],
  "Romantic Fantasy": ["Romantasy"],
  "Romantasy": ["Romantasy"],
  "Fantasy Romance": ["Romantasy"],
  "Contemporary": ["Contemporain"],
  "Contemporary Fiction": ["Contemporain"],
  "Literary Fiction": ["Contemporain"],
  "Feel Good": ["Feel-good"],
  "Romantic Comedy": ["Rom-com"],
  "Romcom": ["Rom-com"],
  "Chick Lit": ["Chick-lit"],
  "Thrillers": ["Thriller"],
  "Psychological Thriller": ["Thriller psychologique"],
  "Psychological": ["Thriller psychologique"],
  "Crime": ["Policier"],
  "Crime Fiction": ["Policier"],
  "Detective": ["Policier"],
  "Mystery": ["Mystère"],
  "Mystery & Detective": ["Policier"],
  "Cozy Mystery": ["Cosy mystery"],
  "Cozy Fantasy": ["Cosy fantasy"],
  "Horror": ["Horreur"],
  "Paranormal": ["Paranormal romance"],
  "Paranormal Romance": ["Paranormal romance"],
  "Urban Fantasy": ["Urban fantasy"],
  "Epic Fantasy": ["Fantasy"],
  "High Fantasy": ["Fantasy"],
  "Science Fiction": ["Science-fiction"],
  "Sci-Fi": ["Science-fiction"],
  "Dystopian": ["Dystopie"],
  "Dystopia": ["Dystopie"],
  "Historical": ["Historique"],
  "Historical Fiction": ["Historique"],
  "Historical Romance": ["Historique"],
  "Young Adult": ["Young adult"],
  "Young Adult Fiction": ["Young adult"],
  "New Adult": ["New adult"],
  "LGBTQ": ["Romance LGBTQ+"],
  "LGBT": ["Romance LGBTQ+"],
  "Queer": ["Romance LGBTQ+"],
  "MM Romance": ["MM Romance"],
  "Erotica": ["Érotique"],
  "Erotic": ["Érotique"],
  "Drama": ["Drame"],
  "Self-Help": ["Développement personnel"],
  "Biography": ["Biographie"],
  "Biography & Autobiography": ["Biographie"],
  "Memoir": ["Témoignage"],
  "Essays": ["Essai"],
  "Comics": ["BD"],
  "Comics & Graphic Novels": ["BD"],
  "Graphic Novel": ["Roman graphique"],
  "Poetry": ["Poésie"],
  "Novella": ["Novella / Nouvelle"],
  "Short Stories": ["Novella / Nouvelle"],
};

const DICTIONARY = new Map<string, string[]>(Object.entries(TRANSLATIONS).map(([k, v]) => [genreKey(k), v]));

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = temp;
    }
  }
  return row[b.length];
}

/** Genre de Lisoria à l'orthographe proche, ou `null`. */
export function closestGenre(raw: string, appGenres: string[]): string | null {
  const key = genreKey(raw);
  if (key.length < 4) return null;
  let best: string | null = null;
  let bestScore = key.length <= 6 ? 3 : 4;
  for (const g of appGenres) {
    const score = distance(key, genreKey(g));
    if (score < bestScore) {
      best = g;
      bestScore = score;
    }
  }
  return best;
}

/** « Fiction / Romance / Contemporary » → les différents libellés à examiner. */
export function splitRaw(raw: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const value of raw) {
    const parts = (value || "").split("/").map((p) => p.trim()).filter(Boolean);
    // « Romance / Contemporary » est un libellé en lui-même quand on le connaît.
    const useful = parts.filter((p) => !TOO_BROAD.has(genreKey(p)));
    const joined = useful.join(" / ");
    const candidates = DICTIONARY.has(genreKey(joined)) ? [joined] : useful;
    for (const c of candidates) {
      const key = genreKey(c);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(c);
    }
  }
  return out;
}

export type GenreMatch = {
  /** Genres de Lisoria reconnus avec certitude. */
  matched: string[];
  /** Libellés que l'administratrice doit trancher. */
  unknown: string[];
};

export function matchGenres(raw: string[], appGenres: string[], decisions: Record<string, string> = {}): GenreMatch {
  const byKey = new Map(appGenres.map((g) => [genreKey(g), g]));
  const matched: string[] = [];
  const unknown: string[] = [];
  const add = (genre: string) => {
    const known = byKey.get(genreKey(genre));
    if (known && !matched.includes(known)) matched.push(known);
    return !!known;
  };
  for (const label of splitRaw(raw)) {
    const key = genreKey(label);
    const decided = decisions[key];
    if (decided === IGNORE) continue;
    if (decided && add(decided)) continue;
    if (add(label)) continue;
    const translated = DICTIONARY.get(key);
    if (translated && translated.map(add).some(Boolean)) continue;
    unknown.push(label);
  }
  return { matched: matched.slice(0, 3), unknown };
}
