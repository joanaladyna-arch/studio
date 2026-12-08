import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { adminEmailKey } from "@/lib/admin-roles";

/**
 * « Fais-je partie de l'équipe du Bureau ? » — répondu par le serveur, pour
 * que l'application des lectrices ne tente jamais une lecture refusée par
 * les règles Firestore.
 */
export async function GET(req: NextRequest) {
  const idToken = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!idToken) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  let email = "";
  let verified = false;
  try {
    const decoded = await (await getAdminAuth()).verifyIdToken(idToken);
    email = decoded.email || "";
    verified = !!decoded.email_verified;
  } catch {
    return NextResponse.json({ error: "Token invalide" }, { status: 401 });
  }

  const none = { role: null, needsVerification: false };
  if (!email) return NextResponse.json(none);

  try {
    const snap = await getAdminDb().collection("admins").doc(adminEmailKey(email)).get();
    const role = snap.data()?.role;
    if (role !== "moderation" && role !== "catalogue") return NextResponse.json(none);
    return NextResponse.json({ role: verified ? role : null, needsVerification: !verified });
  } catch (err) {
    console.error("[admin/me]", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
