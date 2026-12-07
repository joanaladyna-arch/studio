/**
 * Nuage des mots : comparaison des mots et repérage des doublons.
 */

export type CloudWord = {
  id: string;
  word: string;
  color?: string;
  addedAt?: any;
  /** Définition affichée (Wiktionnaire, ou celle de la lectrice si `mine`). */
  def?: string;
  nature?: string;
  /** Définition d'origine, conservée quand la lectrice écrit la sienne. */
  wiki?: string;
  mine?: boolean;
  /** `true` une fois le Wiktionnaire interrogé, qu'il ait répondu ou non « rien ». */
  looked?: boolean;
  /** Orthographe proposée quand le mot est introuvable. */
  suggestion?: string;
  /** La lectrice a voulu rajouter ce mot : un (i) le signale. */
  again?: boolean;
};

/** Même mot écrit pareil : majuscules, espaces et apostrophes ne comptent pas. */
export const exactKey = (w: string) => w.normalize("NFC").replace(/’/g, "'").replace(/\s+/g, " ").trim().toLowerCase();

/** Même mot aux accents près. */
export const looseKey = (w: string) => exactKey(w).normalize("NFD").replace(/[̀-ͯ]/g, "");

const age = (w: CloudWord) => w.addedAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;

export type Duplicate = { remove: CloudWord; keep: CloudWord };

/**
 * Doublons à retirer :
 * - le même mot enregistré deux fois : on garde celui qui a une définition
 *   personnelle, sinon le plus ancien ;
 * - une variante sans définition propre d'un mot qui en a une (« venale » à
 *   côté de « vénale »). Deux mots qui ont chacun leur définition (« mur » et
 *   « mûr ») sont différents : on garde les deux.
 */
export function findDuplicates(words: CloudWord[]): Duplicate[] {
  const out: Duplicate[] = [];
  const exact = new Map<string, CloudWord>();
  [...words]
    .sort((a, b) => Number(!!b.mine) - Number(!!a.mine) || age(a) - age(b))
    .forEach((w) => {
      const kept = exact.get(exactKey(w.word));
      if (kept) out.push({ remove: w, keep: kept });
      else exact.set(exactKey(w.word), w);
    });

  const loose = new Map<string, CloudWord[]>();
  exact.forEach((w) => {
    const key = looseKey(w.word);
    loose.set(key, [...(loose.get(key) || []), w]);
  });
  loose.forEach((variants) => {
    const defined = variants.find((w) => w.looked && w.def);
    if (!defined) return;
    variants
      .filter((w) => w !== defined && w.looked && !w.def)
      .forEach((w) => out.push({ remove: w, keep: defined }));
  });
  return out;
}
