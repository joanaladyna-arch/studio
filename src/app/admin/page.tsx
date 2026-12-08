"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useUser } from "@/firebase";
import { useBureau } from "@/components/bureau/data";
import { PageHeader, Panel, ScrollBox } from "@/components/bureau/ui";
import { canAccess, type BureauSection } from "@/lib/admin-roles";
import { getBookIssues } from "@/lib/book-issues";

export default function BureauHomePage() {
  const { user } = useUser();
  const { role, counts, masterBooks, loadMasterBooks, readers, loadReaders } = useBureau();
  const withCatalogue = canAccess(role, "catalogue");

  useEffect(() => {
    if (withCatalogue) loadMasterBooks();
    loadReaders();
  }, [withCatalogue, loadMasterBooks, loadReaders]);

  const active = readers?.list.filter((r) => r.bookCount > 0) || [];
  const incomplete = masterBooks?.filter((b) => getBookIssues(b).length > 0).length;
  const noGenre = masterBooks?.filter((b) => !Array.isArray(b.genres) || b.genres.length === 0).length;

  const stats: { value: string | number | undefined; label: string }[] = [
    ...(role === "owner"
      ? [
          { value: readers?.list.length, label: "inscrites" },
          { value: readers ? active.length : undefined, label: "avec des livres" },
          {
            value: readers ? Math.round(active.reduce((s, r) => s + r.bookCount, 0) / Math.max(active.length, 1)) : undefined,
            label: "livres en moyenne",
          },
        ]
      : []),
    ...(withCatalogue ? [{ value: incomplete, label: "fiches à compléter" }] : []),
  ];

  const todo: { count: number | undefined; label: string; section: BureauSection; href: string; action: string }[] = [
    { count: counts?.messages, label: "Messages de lectrices", section: "a-traiter", href: "/admin/a-traiter", action: "Lire" },
    { count: counts?.missing, label: "Livres signalés introuvables", section: "a-traiter", href: "/admin/a-traiter?onglet=manquants", action: "Ajouter" },
    { count: counts?.quotes, label: "Citations proposées", section: "a-traiter", href: "/admin/a-traiter?onglet=citations", action: "Valider" },
    { count: counts?.publishers, label: "Propositions d'éditeurs", section: "a-traiter", href: "/admin/a-traiter?onglet=editeurs", action: "Voir" },
    { count: counts?.news, label: "Actualités en attente", section: "actualites", href: "/admin/actualites", action: "Vérifier" },
    { count: noGenre, label: "Livres sans genre", section: "catalogue", href: "/admin/catalogue?onglet=genres", action: "Classer" },
  ];
  const visible = todo.filter((t) => canAccess(role, t.section));
  const pending = visible.filter((t) => t.count !== 0);
  const firstName = role === "owner" ? "Joana" : user?.displayName?.split(" ")[0] || "";

  return (
    <>
      <PageHeader title={`Bonjour ${firstName}`.trim()} subtitle="Voici ce qui t'attend." />
      {stats.length > 0 && (
        <Panel className="flex flex-wrap">
          {stats.map((s) => (
            <div key={s.label} className="min-w-[140px] flex-1 px-6 py-4">
              <div className="font-headline text-4xl text-[#7a5436]">{s.value ?? "…"}</div>
              <div className="text-[#5c5148]">{s.label}</div>
            </div>
          ))}
        </Panel>
      )}
      <h2 className="font-headline text-2xl">À faire</h2>
      <Panel>
        <ScrollBox className="max-h-[420px]">
          {pending.length === 0 && <p className="p-5 italic text-[#5c5148]">Tout est à jour.</p>}
          <ul>
            {pending.map((t) => (
              <li key={t.label} className="flex flex-wrap items-center gap-4 border-b border-[#efe7dd] px-5 py-3 last:border-0">
                <span className="w-12 font-headline text-2xl text-[#a8506e]">{t.count ?? "…"}</span>
                <strong className="min-w-[200px] flex-1 font-semibold">{t.label}</strong>
                <Link href={t.href} className="inline-flex min-h-11 items-center rounded-lg bg-[#19232e] px-5 text-sm text-white">
                  {t.action}
                </Link>
              </li>
            ))}
          </ul>
        </ScrollBox>
      </Panel>
    </>
  );
}
