"use client";

import { useEffect, useState } from "react";
import { AdminMessagerie } from "@/components/admin-messagerie";
import { PublisherReviewQueue } from "@/components/publisher-review-queue";
import { MissingBookReportsQueue } from "@/components/missing-book-reports-queue";
import { QuoteSubmissionsQueue } from "@/components/quote-submissions-queue";
import { useBureau } from "@/components/bureau/data";
import { PageHeader, Tabs } from "@/components/bureau/ui";

type Tab = "messages" | "editeurs" | "manquants" | "citations";

export default function InboxPage() {
  const { role, counts, refreshCounts } = useBureau();
  const [tab, setTab] = useState<Tab>("messages");

  // Lien direct depuis l'accueil : /admin/a-traiter?onglet=citations
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("onglet") as Tab | null;
    if (wanted) setTab(wanted);
  }, []);

  const label = (text: string, count?: number) => (count ? `${text} (${count})` : text);

  return (
    <>
      <PageHeader title="À traiter" subtitle="Ce que les lectrices et les éditeurs t'ont envoyé." />
      <Tabs<Tab>
        tabs={[
          { id: "messages", label: label("Messages", counts?.messages) },
          { id: "editeurs", label: label("Éditeurs", counts?.publishers) },
          { id: "manquants", label: label("Livres manquants", counts?.missing) },
          { id: "citations", label: label("Citations", counts?.quotes) },
        ]}
        value={tab}
        onChange={(next) => {
          setTab(next);
          refreshCounts();
        }}
      />
      {tab === "messages" && <AdminMessagerie showEmail={role === "owner"} onChanged={refreshCounts} />}
      {tab === "editeurs" && <PublisherReviewQueue />}
      {tab === "manquants" && <MissingBookReportsQueue onChanged={refreshCounts} />}
      {tab === "citations" && <QuoteSubmissionsQueue />}
    </>
  );
}
