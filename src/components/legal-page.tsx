"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/**
 * Passage à renseigner par l'éditeur avant la mise en ligne. Surligné pour
 * qu'aucun champ ne soit oublié : tant qu'il en reste, la page n'est pas prête.
 */
export function Todo({ children, verify }: { children: React.ReactNode; verify?: boolean }) {
  return (
    <mark className="rounded bg-amber-200/80 px-1 not-italic font-medium text-amber-950">
      [{verify ? "À VÉRIFIER" : "À COMPLÉTER"} : {children}]
    </mark>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-headline italic text-2xl text-primary">{title}</h2>
      <div className="space-y-3 text-[15px] leading-relaxed text-foreground/85 [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  useEffect(() => {
    document.title = `${title} – Lisoria`;
  }, [title]);

  return (
    <article className="mx-auto max-w-3xl space-y-8 pb-6">
      <Link href="/" className="inline-flex items-center gap-2 text-sm italic text-primary/70 hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Retour à Lisoria
      </Link>
      <header className="space-y-2">
        <h1 className="font-headline italic text-4xl sm:text-5xl text-primary">{title}</h1>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Dernière mise à jour : {updated}</p>
      </header>
      <div className="glass-card bg-white/60 border-none p-6 sm:p-10 space-y-9">{children}</div>
    </article>
  );
}
