"use client";

import { useState } from "react";
import { AppMenuSettings } from "@/components/bureau/app-menu-settings";
import { TeamSettings } from "@/components/bureau/team-settings";
import { PageHeader, Tabs } from "@/components/bureau/ui";

type Tab = "equipe" | "menu";

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("equipe");

  return (
    <>
      <PageHeader title="Réglages" subtitle="Réservé à la propriétaire." />
      <Tabs<Tab>
        tabs={[
          { id: "equipe", label: "Équipe" },
          { id: "menu", label: "Menu de l'application" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "equipe" ? <TeamSettings /> : <AppMenuSettings />}
    </>
  );
}
