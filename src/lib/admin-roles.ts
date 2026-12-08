/**
 * Équipe du Bureau (/admin) : qui a le droit de voir quoi.
 *
 * - La propriétaire (ADMIN_EMAILS) a accès à tout.
 * - Les autres personnes sont inscrites dans `admins/{e-mail}` avec un rôle,
 *   et doivent avoir confirmé leur adresse.
 *
 * Ces listes ne servent qu'à l'affichage : la vraie protection est dans les
 * règles Firestore (firestore.rules) et dans les routes serveur.
 */

export type AdminRole = "owner" | "moderation" | "catalogue";

export type BureauSection =
  | "accueil"
  | "a-traiter"
  | "actualites"
  | "catalogue"
  | "lectrices"
  | "outils"
  | "reglages";

export const ROLE_LABELS: Record<AdminRole, string> = {
  owner: "Propriétaire",
  moderation: "Modération",
  catalogue: "Catalogue",
};

const ACCESS: Record<AdminRole, BureauSection[]> = {
  owner: ["accueil", "a-traiter", "actualites", "catalogue", "lectrices", "outils", "reglages"],
  moderation: ["accueil", "a-traiter", "actualites"],
  catalogue: ["accueil", "catalogue", "outils"],
};

export const canAccess = (role: AdminRole, section: BureauSection) => ACCESS[role].includes(section);

export const adminEmailKey = (email: string) => email.trim().toLowerCase();
