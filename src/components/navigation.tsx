
"use client";

import { useState, useEffect } from "react";
import { LEGAL_ROUTES } from "@/components/auth-guard";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminRole } from "@/hooks/use-admin-role";
import { MaskIcon } from "@/components/mask-icon";
import { useSeasonalLogo } from "@/lib/seasonal-logo";
import { useAuth, useUser, useFirestore } from "@/firebase";
import { doc, getDoc, getDocs, collection } from "firebase/firestore";
import { signOut } from "firebase/auth";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { NotificationBell } from "@/components/notification-bell";

// Icônes fournies par Joana (public/icons/nav) : même signature qu'une icône
// lucide (className), pour que le reste de la navigation ne change pas.
const navIcon = (src: string) =>
  function NavIcon({ className }: { className?: string }) {
    return <MaskIcon src={src} className={className} />;
  };
const HomeIcon = navIcon("/icons/nav/accueil.svg");
const LibraryIcon = navIcon("/icons/nav/bibliotheque.svg");
const AddIcon = navIcon("/icons/nav/ajouter.svg");
const HeartsIcon = navIcon("/icons/nav/coeurs.svg");
const LoungeNavIcon = navIcon("/icons/nav/lounge.svg");
const JournalIcon = navIcon("/icons/nav/journal.svg");
const ProfileIcon = navIcon("/icons/nav/profil.svg");
const LogoutIcon = navIcon("/icons/nav/sortie.svg");

// "id" est la clé stable utilisée pour stocker les personnalisations
// (nom, visibilité) dans Firestore — séparée du href, qui lui ne change
// jamais puisqu'il pointe vers une page réelle du code.
export const navItems = [
  { id: "home", href: "/", label: "Accueil", icon: HomeIcon },
  { id: "library", href: "/library", label: "Bibliothèque", icon: LibraryIcon },
  { id: "add", href: "/add", label: "Ajouter", icon: AddIcon },
  { id: "coeur-de-plume", href: "/coups-de-coeur", label: "Coups de Cœur", icon: HeartsIcon },
  { id: "lounge", href: "/community", label: "Lounge", icon: LoungeNavIcon },
  { id: "journal", href: "/journal", label: "Journal", icon: JournalIcon },
  { id: "profile", href: "/profile", label: "Profil", icon: ProfileIcon },
];

type NavOverride = { label?: string; visible?: boolean };

export function Navigation() {
  const pathname = usePathname();
  const auth = useAuth();
  const { user } = useUser();
  const db = useFirestore();
  const router = useRouter();
  const { toast } = useToast();
  const logoSrc = useSeasonalLogo();
  const [overrides, setOverrides] = useState<Record<string, NavOverride>>({});
  const [hasUnseenActuality, setHasUnseenActuality] = useState(false);

  // Lu une seule fois au montage (la Navigation reste montée tout au long
  // de la navigation côté client grâce au layout racine) : pas besoin de
  // re-lire à chaque changement de page.
  useEffect(() => {
    if (!db) return;
    getDoc(doc(db, "config", "navigation"))
      .then((snap) => {
        if (snap.exists()) setOverrides(snap.data()?.items || {});
      })
      .catch(() => {
        // Échec silencieux : on garde simplement les noms/visibilités
        // par défaut, jamais bloquant pour la navigation elle-même.
      });
  }, [db]);

  // Point d'alerte sur "Actualités" : compare les actualités des auteurs
  // suivis à la dernière visite de la page (lastSeenActualityAt). Échoue
  // toujours silencieusement — un indicateur en moins n'est jamais
  // bloquant pour la navigation elle-même.
  useEffect(() => {
    if (!db || !user) return;
    (async () => {
      try {
        const profileSnap = await getDoc(doc(db, "users", user.uid));
        const followedAuthors: string[] = profileSnap.data()?.followedAuthors || [];
        if (followedAuthors.length === 0) return;
        const lastSeenMillis = profileSnap.data()?.lastSeenActualityAt?.toMillis?.() || 0;
        const actSnap = await getDocs(collection(db, "actualites"));
        const hasNew = actSnap.docs.some((d) => {
          const data: any = d.data();
          if (!data.authorSlug || !followedAuthors.includes(data.authorSlug)) return false;
          return (data.publishedAt?.toMillis?.() || 0) > lastSeenMillis;
        });
        setHasUnseenActuality(hasNew);
      } catch {
        // silencieux
      }
    })();
  }, [db, user]);

  // "Admin" n'apparaît que pour la propriétaire et les membres de l'équipe.
  // Le lien n'est volontairement pas personnalisable, pour ne pas se couper
  // l'accès à l'écran qui permet justement de gérer cette personnalisation.
  const { role: adminRole, needsVerification } = useAdminRole();
  const isAdmin = !!adminRole || needsVerification;
  const visibleNavItems = navItems
    .map((item) => ({
      ...item,
      label: overrides[item.id]?.label?.trim() || item.label,
      visible: overrides[item.id]?.visible !== false,
    }))
    .filter((item) => item.visible);
  const allNavItems = [
    ...visibleNavItems,
    ...(isAdmin ? [{ id: "admin", href: "/admin", label: "Admin", icon: ShieldCheck }] : []),
  ];

  const handleLogout = async () => {
    if (!auth) return;
    try {
      await signOut(auth);
      toast({
        title: "Déconnexion",
        description: "À bientôt sur Lisoria !",
      });
      router.push("/login");
    } catch (error) {
      console.error("LISORIA Auth Error:", error);
    }
  };

  if (pathname === "/login" || pathname === "/signup" || pathname.startsWith("/p/")) return null;
  if (!user && LEGAL_ROUTES.includes(pathname)) return null;

  return (
    <>
      <nav className="hidden lg:flex fixed top-0 left-0 right-0 z-50 bg-white/60 backdrop-blur-xl border-b border-white/40 h-24 items-center justify-center gap-4 px-4 shadow-sm overflow-x-auto">
        <div className="flex items-center gap-2 mr-4 shrink-0 cursor-pointer group" onClick={() => router.push("/")}>
          <img src={logoSrc} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl shadow-md group-hover:scale-110 transition-transform" />
          <span className="font-headline text-3xl tracking-widest italic text-primary/80 uppercase whitespace-nowrap">LISORIA</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {allNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                className={cn(
                  "group flex items-center gap-2 shrink-0 transition-all duration-500 py-3 px-3 rounded-2xl",
                  isActive
                    ? "text-primary bg-primary/5 font-medium shadow-[inset_0_0_20px_rgba(0,0,0,0.02)]"
                    : "text-muted-foreground hover:text-primary hover:bg-white"
                )}
              >
                <Icon className={cn("h-7 w-7 shrink-0 transition-all duration-500", isActive && "scale-110 text-primary fill-primary/10")} />
                <span className="hidden 2xl:inline text-sm font-headline italic whitespace-nowrap">{item.label}</span>
                {item.id === "lounge" && hasUnseenActuality && (
                  <span className="h-2 w-2 rounded-full bg-rose-500 shrink-0" />
                )}
              </Link>
            );
          })}
        </div>
        <div className="ml-4 flex items-center gap-2 shrink-0">
          <NotificationBell />
          <button
            onClick={handleLogout}
            className="text-muted-foreground hover:text-destructive transition-all p-3 rounded-full hover:bg-red-50 group shrink-0"
            title="Déconnexion"
          >
            <LogoutIcon className="h-8 w-8 group-hover:rotate-12 transition-transform" />
          </button>
        </div>
      </nav>

      {/* Cloche flottante sur mobile/tablette : la nav basse n'a pas de
          barre haute où loger la cloche comme sur desktop. */}
      <div
        className="fixed z-50 lg:hidden bg-white/80 backdrop-blur-xl rounded-full shadow-md"
        style={{ top: "max(env(safe-area-inset-top), 12px)", right: "12px" }}
      >
        <NotificationBell />
      </div>

      {/* Barre de navigation mobile — fixée en bas avec support de la
          barre système Android (boutons retour/accueil/multitâche) et de
          l'encoche/home indicator iOS via env(safe-area-inset-bottom).
          Sans ce padding, les icônes sont cachées sous la barre système
          sur les appareils Android avec navigation par boutons. */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-3xl border-t border-white/40 px-1 pt-2 flex items-end lg:hidden shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.1)]"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 12px)" }}
      >
        {allNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 transition-all duration-300 flex-1 min-w-0 py-1 px-0 rounded-xl",
                isActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              <div className={cn(
                "relative p-1 min-[400px]:p-1.5 rounded-xl transition-all duration-300",
                isActive ? "bg-primary/10 scale-110 shadow-sm" : "bg-transparent"
              )}>
                <Icon className={cn("h-7 w-7", isActive && "fill-primary/20")} />
                {item.id === "lounge" && hasUnseenActuality && (
                  <span className="absolute top-0 right-0 h-2 w-2 rounded-full bg-rose-500" />
                )}
              </div>
              <span className={cn(
                "text-[8px] font-headline italic font-bold transition-all leading-tight text-center w-full truncate px-0.5",
                isActive ? "opacity-100" : "opacity-75"
              )}>{item.label}</span>
            </Link>
          );
        })}
        <button
          onClick={handleLogout}
          className="flex flex-col items-center justify-center gap-0.5 transition-all duration-300 flex-1 min-w-0 py-1 px-0 rounded-xl text-muted-foreground"
        >
          <div className="relative p-1 min-[400px]:p-1.5 rounded-xl bg-transparent">
            <LogoutIcon className="h-7 w-7" />
          </div>
          <span className="text-[8px] font-headline italic font-bold opacity-75 leading-tight truncate w-full text-center px-0.5">Quitter</span>
        </button>
      </nav>
    </>
  );
}
