import { NextRequest, NextResponse } from "next/server";
import { requireTeam } from "@/lib/admin-server";

/**
 * Route API serveur qui utilise l'API vision de Claude (Anthropic) pour
 * extraire les annonces de sorties de livres (titre, auteur, éditeur,
 * date) contenues dans une capture d'écran — posts Instagram d'éditeurs,
 * pages catalogue, etc.
 *
 * Ne renvoie JAMAIS de couverture : c'est un choix produit volontaire,
 * l'administratrice ajoute elle-même l'image lors de la validation
 * (voir AdminActualitesQueue) plutôt que de faire confiance à un rognage
 * automatique de la capture, peu fiable et parfois hors-sujet (visuel de
 * fond du post plutôt que la vraie couverture du livre).
 *
 * Protégée par vérification du token Firebase de l'utilisatrice
 * connectée (et non par un simple secret partagé comme le cron) car
 * cette route est appelée depuis le navigateur admin, pas par un
 * déclencheur serveur-à-serveur — et elle a un coût réel par appel
 * (facturation Anthropic à l'usage), donc ne doit jamais être ouverte au
 * public.
 */

export const maxDuration = 60;

/** Les causes de panne les plus probables, dites clairement. */
function frenchError(status: number, message: string): string {
  if (/credit balance/i.test(message)) return "Le compte Anthropic n'a plus de crédit. Ajoute du crédit sur console.anthropic.com (rubrique Billing).";
  if (status === 401 || /api[- ]?key/i.test(message)) return "La clé ANTHROPIC_API_KEY enregistrée dans Vercel n'est pas valide.";
  if (status === 404 || /model/i.test(message)) return `Le modèle d'analyse n'est pas disponible (${message}).`;
  if (status === 429 || status === 529) return "Le service d'analyse est saturé. Réessaie dans quelques minutes.";
  return `L'analyse a échoué : ${message}`;
}

const extractionPrompt = (today: string) => `Cette image est une capture d'écran d'un post/page annonçant la sortie d'un ou plusieurs livres (souvent romance/dark romance/young adult, éditeurs francophones).

Extrais chaque livre annoncé sous forme de tableau JSON, avec ces champs exacts pour chaque livre :
- title (titre du livre, avec le numéro de tome s'il est indissociable du titre)
- author (nom de l'auteur, tel qu'affiché ; chaîne vide si non lisible — ne jamais deviner)
- publisher (nom de l'éditeur si visible, ex: "Éditions Addictives", "BMR", "&H", "Hugo Poche" — sinon chaîne vide)
- releaseDate (date de sortie au format YYYY-MM-DD)
- content (une phrase courte en français décrivant l'annonce)

IMPORTANT sur les dates : les dates affichées dans ces captures sont TOUJOURS au format français JOUR.MOIS (ex: "12.11" = 12 novembre, PAS le 12 décembre). Ne jamais interpréter au format américain mois/jour. Nous sommes le ${today} : si seul JJ.MM est visible sans année, choisis la prochaine date à venir correspondant à ce jour et ce mois (ou une date de moins d'un mois dans le passé). Si aucune date n'est visible, laisse une chaîne vide.

Si l'image ne contient AUCUNE annonce de livre exploitable (capture non pertinente), renvoie un tableau vide [].

Réponds UNIQUEMENT avec le JSON brut (un tableau, même pour un seul livre), sans texte autour, sans balises markdown.`;

interface ExtractedBook {
  title: string;
  author: string;
  publisher: string;
  releaseDate: string;
  content: string;
}

function parseJsonResponse(text: string): ExtractedBook[] {
  // Le tableau JSON, même s'il est entouré de balises ou d'une phrase.
  const cleaned = text.slice(text.indexOf("["), text.lastIndexOf("]") + 1);
  try {
    const parsed = JSON.parse(cleaned);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function extractFromImage(base64: string, mediaType: string, apiKey: string): Promise<{ books: ExtractedBook[]; error?: string }> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 2048,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data: base64 } },
            { type: "text", text: extractionPrompt(new Date().toISOString().slice(0, 10)) },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    const message = errBody?.error?.message || `Erreur Anthropic HTTP ${res.status}`;
    console.error(`[vision-import] Anthropic HTTP ${res.status}: ${message}`);
    return { books: [], error: frenchError(res.status, message) };
  }

  const data = await res.json();
  const text = data?.content?.[0]?.text || "";
  const books = parseJsonResponse(text);
  if (books.length === 0 && text.trim() && !/\[\s*\]/.test(text)) {
    return { books: [], error: "Réponse de l'analyse illisible (JSON non reconnu)" };
  }
  return { books };
}

export async function POST(req: NextRequest) {
  const who = await requireTeam(req, ["moderation"]);
  if ("error" in who) return who.error;

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "La clé ANTHROPIC_API_KEY n'est pas enregistrée dans Vercel (Settings → Environment Variables)." }, { status: 500 });
  }

  const body = await req.json().catch(() => null);
  const images: { base64: string; mediaType: string }[] = body?.images || [];
  if (!Array.isArray(images) || images.length === 0) {
    return NextResponse.json({ error: "Aucune image fournie" }, { status: 400 });
  }
  if (images.length > 20) {
    return NextResponse.json({ error: "Maximum 20 images par lot" }, { status: 400 });
  }

  const results: (ExtractedBook & { sourceImageIndex: number })[] = [];
  const errors: { imageIndex: number; message: string }[] = [];
  for (let i = 0; i < images.length; i++) {
    try {
      const { books, error } = await extractFromImage(images[i].base64, images[i].mediaType, apiKey);
      if (error) errors.push({ imageIndex: i, message: error });
      for (const b of books) {
        results.push({ ...b, sourceImageIndex: i });
      }
    } catch (err) {
      console.error(`[vision-import] Error on image ${i}:`, err);
      errors.push({ imageIndex: i, message: (err as Error)?.message || "Erreur inconnue" });
      // Une image qui échoue ne doit pas faire tomber tout le lot.
    }
  }

  return NextResponse.json({ results, imagesProcessed: images.length, errors });
}
