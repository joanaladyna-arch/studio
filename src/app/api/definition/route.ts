import { NextRequest, NextResponse } from "next/server";
import { lookup, suggest } from "@/lib/wiktionary";

/** Courte définition d'un mot du Nuage, lue dans le Wiktionnaire français. */
export async function GET(req: NextRequest) {
  const word = (new URL(req.url).searchParams.get("mot") || "").trim().toLowerCase();
  // Un mot ou une courte expression, jamais un texte libre.
  if (!word || word.length > 60 || !/^[\p{L}\p{M}’' -]+$/u.test(word)) {
    return NextResponse.json({ definition: null });
  }
  try {
    const definition = await lookup(word);
    // Mot introuvable : peut-être une faute d'orthographe.
    const suggestion = definition ? null : await suggest(word).catch(() => null);
    return NextResponse.json({ definition, suggestion }, { headers: { "Cache-Control": "public, s-maxage=86400" } });
  } catch (err) {
    console.error("[definition]", err);
    // 502 : l'application réessaiera plus tard, sans noter « pas de définition ».
    return NextResponse.json({ error: "Wiktionnaire indisponible" }, { status: 502 });
  }
}
