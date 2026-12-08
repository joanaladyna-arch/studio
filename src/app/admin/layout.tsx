"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { sendEmailVerification } from "firebase/auth";
import { Loader2 } from "lucide-react";
import { useUser } from "@/firebase";
import { useAdminRole } from "@/hooks/use-admin-role";
import { useAdminMode } from "@/components/admin-mode";
import { BureauDataProvider, useBureau, type Counts } from "@/components/bureau/data";
import { Btn } from "@/components/bureau/ui";
import { canAccess, ROLE_LABELS, type AdminRole, type BureauSection } from "@/lib/admin-roles";
import { cn } from "@/lib/utils";

const MENU: { section: BureauSection; href: string; label: string; badge?: (c: Counts) => number }[] = [
  { section: "accueil", href: "/admin", label: "Accueil" },
  { section: "a-traiter", href: "/admin/a-traiter", label: "À traiter", badge: (c) => c.messages + c.missing + c.quotes + c.publishers },
  { section: "actualites", href: "/admin/actualites", label: "Actualités", badge: (c) => c.news },
  { section: "catalogue", href: "/admin/catalogue", label: "Catalogue" },
  { section: "lectrices", href: "/admin/lectrices", label: "Lectrices" },
  { section: "outils", href: "/admin/outils", label: "Outils" },
  { section: "reglages", href: "/admin/reglages", label: "Réglages" },
];

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[#f4ece2] p-8 text-center text-[#19232e]">
      {children}
    </div>
  );
}

function VerifyAddress({ onDone }: { onDone: () => void }) {
  const { user } = useUser();
  const [message, setMessage] = useState("");

  const send = async () => {
    if (!user) return;
    try {
      await sendEmailVerification(user);
      setMessage("Message envoyé. Ouvre le lien reçu, puis reviens ici.");
    } catch {
      setMessage("Envoi impossible pour le moment. Réessaie dans quelques minutes.");
    }
  };

  const check = async () => {
    if (!user) return;
    await user.reload();
    await user.getIdToken(true);
    if (!user.emailVerified) setMessage("L'adresse n'est pas encore confirmée.");
    onDone();
  };

  return (
    <Centered>
      <h1 className="font-headline text-3xl">Confirme ton adresse</h1>
      <p className="max-w-md text-[#5c5148]">Tu fais partie de l'équipe. Il reste à prouver que {user?.email} est bien à toi.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Btn variant="dark" onClick={send}>Recevoir le message</Btn>
        <Btn onClick={check}>J'ai confirmé</Btn>
      </div>
      {message && <p role="status" className="text-sm">{message}</p>}
    </Centered>
  );
}

function Sidebar({ role }: { role: AdminRole }) {
  const pathname = usePathname();
  const router = useRouter();
  const { counts } = useBureau();
  const { setAdminMode } = useAdminMode();

  return (
    <nav aria-label="Bureau" className="flex flex-col gap-1 bg-[#19232e] p-3 lg:w-56 lg:shrink-0 lg:p-4">
      <div className="flex items-baseline justify-between gap-2 px-3 pb-2 lg:flex-col lg:items-start lg:pb-5 lg:pt-3">
        <span className="font-headline text-2xl italic text-[#f4ece2]">Lisoria</span>
        <span className="text-xs uppercase tracking-[0.16em] text-[#d6bb9d]">
          Bureau{role !== "owner" && ` · ${ROLE_LABELS[role]}`}
        </span>
      </div>
      <div className="bureau-scroll flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {MENU.filter((m) => canAccess(role, m.section)).map((m) => {
          const current = pathname === m.href;
          const badge = counts && m.badge ? m.badge(counts) : 0;
          return (
            <Link
              key={m.href}
              href={m.href}
              aria-current={current ? "page" : undefined}
              className={cn(
                "flex min-h-11 shrink-0 items-center justify-between gap-2 rounded-lg px-3 text-sm",
                current ? "bg-[#d6bb9d] font-semibold text-[#19232e]" : "text-[#f4ece2] hover:bg-white/10"
              )}
            >
              {m.label}
              {badge > 0 && <span className="rounded-full bg-[#8a6342] px-2 text-xs text-white">{badge}</span>}
            </Link>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => {
          setAdminMode(false);
          router.push("/");
        }}
        className="mt-2 min-h-11 rounded-lg border border-[#8a6342] text-sm text-[#d6bb9d] hover:bg-white/10 lg:mt-6"
      >
        Voir comme lectrice
      </button>
    </nav>
  );
}

export default function BureauLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { role, needsVerification, loading, refresh } = useAdminRole();

  if (loading) {
    return (
      <Centered>
        <Loader2 className="h-8 w-8 animate-spin opacity-50" />
      </Centered>
    );
  }
  if (needsVerification) return <VerifyAddress onDone={refresh} />;
  if (!role) {
    return (
      <Centered>
        <p className="italic">Accès réservé aux gardiens de Lisoria.</p>
        <Link href="/" className="underline">Retour à l'application</Link>
      </Centered>
    );
  }

  const section = MENU.find((m) => m.href === pathname)?.section ?? "accueil";

  return (
    <BureauDataProvider role={role}>
      <div className="flex min-h-[100dvh] flex-col bg-[#f4ece2] text-[#19232e] lg:flex-row">
        <Sidebar role={role} />
        <main className="min-w-0 flex-1 space-y-5 p-4 pb-16 sm:p-8">
          {canAccess(role, section) ? children : <p className="italic">Cette page n'est pas ouverte à ton rôle.</p>}
        </main>
      </div>
    </BureauDataProvider>
  );
}
