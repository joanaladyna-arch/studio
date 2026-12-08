"use client";

import { useCallback, useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { useFirestore } from "@/firebase";
import { ActualitesManager } from "@/components/actualites-manager";
import { AdminActualitesQueue } from "@/components/admin-actualites-queue";
import { AppUpdateBroadcaster } from "@/components/app-update-broadcaster";
import { VisionImportManager } from "@/components/vision-import-manager";
import { useBureau } from "@/components/bureau/data";
import { Btn, PageHeader, Panel, ScrollBox, Tabs } from "@/components/bureau/ui";

type Tab = "attente" | "publiees" | "importer" | "annoncer";

function SentAnnouncements({ version }: { version: number }) {
  const db = useFirestore();
  const [list, setList] = useState<any[] | null>(null);

  useEffect(() => {
    if (!db) return;
    getDocs(query(collection(db, "notifications"), where("broadcast", "==", true)))
      .then((snap) =>
        setList(
          snap.docs
            .map((d) => ({ ...d.data(), id: d.id } as any))
            .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
        )
      )
      .catch((err) => {
        console.error("Load Announcements Error:", err);
        setList([]);
      });
  }, [db, version]);

  return (
    <Panel>
      <h2 className="border-b border-[#efe7dd] px-5 py-3 font-headline text-xl">Annonces envoyées</h2>
      <ScrollBox className="max-h-[360px]">
        {list?.length === 0 && <p className="p-5 italic text-[#5c5148]">Aucune annonce pour l'instant.</p>}
        <ul>
          {(list || []).map((n) => (
            <li key={n.id} className="border-b border-[#efe7dd] px-5 py-3 last:border-0">
              <strong className="font-semibold">{n.title}</strong>
              <span className="ml-2 text-[13px] text-[#5c5148]">{n.createdAt?.toDate?.().toLocaleDateString("fr-FR")}</span>
              {n.body && <p className="whitespace-pre-line text-sm text-[#5c5148]">{n.body}</p>}
            </li>
          ))}
        </ul>
      </ScrollBox>
    </Panel>
  );
}

export default function NewsPage() {
  const { role, counts, refreshCounts } = useBureau();
  const [tab, setTab] = useState<Tab>("attente");
  const [queueKey, setQueueKey] = useState(0);
  const [sent, setSent] = useState(0);
  const [autoNew, setAutoNew] = useState(false);
  const consumeAutoNew = useCallback(() => setAutoNew(false), []);

  return (
    <>
      <PageHeader
        title="Actualités"
        subtitle="Les sorties et nouvelles que voient les lectrices."
        actions={
          <Btn
            variant="dark"
            onClick={() => {
              setTab("publiees");
              setAutoNew(true);
            }}
          >
            + Nouvelle actualité
          </Btn>
        }
      />
      <Tabs<Tab>
        tabs={[
          { id: "attente", label: counts?.news ? `En attente (${counts.news})` : "En attente" },
          { id: "publiees", label: "Publiées" },
          { id: "importer", label: "Importer des captures" },
          ...(role === "owner" ? [{ id: "annoncer" as Tab, label: "Annoncer" }] : []),
        ]}
        value={tab}
        onChange={(next) => {
          setTab(next);
          refreshCounts();
        }}
      />
      {tab === "attente" && (
        <Panel className="p-4 sm:p-5">
          <ScrollBox>
            <AdminActualitesQueue key={queueKey} />
          </ScrollBox>
        </Panel>
      )}
      {tab === "publiees" && (
        <Panel className="p-4 sm:p-5">
          <ScrollBox>
            <ActualitesManager popup autoNew={autoNew} onAutoNew={consumeAutoNew} />
          </ScrollBox>
        </Panel>
      )}
      {/* Reste monté : une analyse en cours n'est pas perdue en changeant d'onglet. */}
      <div hidden={tab !== "importer"}>
        <Panel className="p-5">
          <VisionImportManager
            onImported={() => {
              setQueueKey((k) => k + 1);
              refreshCounts();
            }}
          />
        </Panel>
      </div>
      {tab === "annoncer" && role === "owner" && (
        <>
          <Panel className="p-5">
            <AppUpdateBroadcaster onSent={() => setSent((v) => v + 1)} />
          </Panel>
          <SentAnnouncements version={sent} />
        </>
      )}
    </>
  );
}
