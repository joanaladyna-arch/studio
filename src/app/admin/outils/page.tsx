"use client";

import { useState } from "react";
import { CoverAuditManager } from "@/components/cover-audit-manager";
import { ExcelImport } from "@/components/bureau/excel-import";
import { MaintenanceList, type Task } from "@/components/bureau/maintenance-list";
import { PageHeader, Panel, Tabs } from "@/components/bureau/ui";
import {
  fillMissingIsbnPublisher,
  fillMissingFieldsFromIsbndb,
  fillMissingDescriptions,
  cleanRawHtmlDescriptions,
  cleanGenres,
  syncAuthors,
} from "@/lib/maintenance";

const FILL: Task[] = [
  { id: "isbn", name: "ISBN et éditeur manquants", description: "Cherche dans la BnF puis Hardcover.", run: fillMissingIsbnPublisher },
  { id: "isbndb", name: "Champs manquants (ISBNdb)", description: "Couverture, éditeur, résumé, pages… pour les livres qui ont un ISBN.", run: fillMissingFieldsFromIsbndb },
  { id: "resumes", name: "Résumés manquants", description: "Cherche dans la BnF puis Google Books.", run: fillMissingDescriptions },
];

const CLEAN: Task[] = [
  { id: "html", name: "Résumés avec du code HTML", description: "Retire les balises visibles dans les résumés.", run: cleanRawHtmlDescriptions },
  { id: "genres", name: "Genres, tropes et thèmes en double", description: "Retire les répétitions sur chaque fiche.", run: cleanGenres },
  { id: "auteurs", name: "Fiches auteurs", description: "Rattache chaque livre à sa fiche auteur.", run: syncAuthors },
];

type Tab = "completer" | "nettoyer" | "importer";

export default function ToolsPage() {
  const [tab, setTab] = useState<Tab>("completer");

  return (
    <>
      <PageHeader title="Outils" subtitle="Entretien du catalogue. Rien ne démarre sans ta confirmation." />
      <Tabs<Tab>
        tabs={[
          { id: "completer", label: "Compléter" },
          { id: "nettoyer", label: "Nettoyer" },
          { id: "importer", label: "Importer un fichier" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {/* Masqués plutôt que démontés : un outil lancé reste visible au retour. */}
      <div hidden={tab !== "completer"} className="space-y-5">
        <MaintenanceList tasks={FILL} />
        <Panel className="p-5">
          <CoverAuditManager />
        </Panel>
      </div>
      <div hidden={tab !== "nettoyer"}>
        <MaintenanceList tasks={CLEAN} />
      </div>
      <div hidden={tab !== "importer"}>
        <ExcelImport />
      </div>
    </>
  );
}
