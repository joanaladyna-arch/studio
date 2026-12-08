import { cleanDescriptionHtml } from "@/lib/utils";

/** Ce qui manque à une fiche du catalogue (liste vide : fiche complète). */
export function getBookIssues(book: any): string[] {
  const issues: string[] = [];
  const desc = (book.description || "").toString();
  if (!desc.trim()) issues.push("Résumé manquant");
  else if (cleanDescriptionHtml(desc) !== desc) issues.push("HTML brut dans le résumé");
  if (!(book.cover || "").toString().trim()) issues.push("Couverture manquante");
  if (!Array.isArray(book.genres) || book.genres.length === 0) issues.push("Genres manquants");
  if (!(book.isbn13 || book.isbn || "").toString().trim()) issues.push("ISBN manquant");
  if (!(book.publisher || "").toString().trim()) issues.push("Éditeur manquant");
  return issues;
}
