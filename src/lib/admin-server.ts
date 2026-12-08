import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb, AdminConfigError } from "@/lib/firebase-admin";
import { ADMIN_EMAILS } from "@/lib/utils";
import { adminEmailKey, type AdminRole } from "@/lib/admin-roles";

/**
 * Vérifie, côté serveur, que l'appel vient de la propriétaire ou d'une
 * personne de l'équipe ayant l'un des rôles autorisés. Renvoie soit la
 * personne identifiée, soit la réponse d'erreur à retourner telle quelle.
 */
export async function requireTeam(
  req: NextRequest,
  roles: AdminRole[] = []
): Promise<{ uid: string; role: AdminRole } | { error: NextResponse }> {
  const idToken = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!idToken) return { error: NextResponse.json({ error: "Non authentifié" }, { status: 401 }) };

  let decoded: { uid: string; email?: string; email_verified?: boolean };
  try {
    decoded = await (await getAdminAuth()).verifyIdToken(idToken);
  } catch (err: any) {
    console.error("[admin] Token verification failed:", err);
    if (err instanceof AdminConfigError) return { error: NextResponse.json({ error: err.message }, { status: 500 }) };
    const reason = err?.errorInfo?.code || err?.code || err?.message || "raison inconnue";
    return { error: NextResponse.json({ error: `Token invalide : ${reason}` }, { status: 401 }) };
  }

  const refused = { error: NextResponse.json({ error: "Accès réservé à l'équipe Lisoria" }, { status: 403 }) };
  if (!decoded.email) return refused;
  if (ADMIN_EMAILS.includes(decoded.email)) return { uid: decoded.uid, role: "owner" };
  if (!decoded.email_verified || roles.length === 0) return refused;

  const snap = await getAdminDb().collection("admins").doc(adminEmailKey(decoded.email)).get();
  const role = snap.data()?.role as AdminRole | undefined;
  return role && roles.includes(role) ? { uid: decoded.uid, role } : refused;
}
