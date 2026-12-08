"use client";

import { useRef, useState } from "react";
import { doc, setDoc, getDoc, serverTimestamp, arrayUnion } from "firebase/firestore";
import * as XLSX from "xlsx";
import { useFirestore } from "@/firebase";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Btn, ConfirmModal, Panel, ScrollBox } from "@/components/bureau/ui";
import { slugify, cleanIsbnValue, stableBookKey, authorKey } from "@/lib/utils";

const normalizeContributor = (raw: string): string => {
  const namePart = raw.split(/\s-\s|\./)[0].trim();
  const parts = namePart.split(",");
  if (parts.length === 2 && parts[0].trim() && parts[1].trim()) {
    return `${parts[1].trim()} ${parts[0].trim()}`;
  }
  return namePart;
};

const getField = (row: any, ...names: string[]): string => {
  const lowerMap: Record<string, any> = {};
  Object.keys(row).forEach((k) => { lowerMap[k.toLowerCase().trim()] = row[k]; });
  for (const name of names) {
    const v = lowerMap[name.toLowerCase()];
    if (v !== undefined && v !== null && v.toString().trim() !== "") return v.toString().trim();
  }
  return "";
};

const downloadTemplate = () => {
  const headers = ["Titre", "Auteur", "Traducteur", "Editeur", "Annee", "ISBN", "Langue", "Pages", "Description", "Genres", "Tropes", "Themes", "Tome"];
  const example = ["Deviant King", "Rina Kent", "Marie Bagot", "BMR", "2024", "9782017286271", "FR", "460", "Le premier tome de la saga Royal Elite.", "Dark romance, New adult", "Enemies to lovers, Forbidden love", "Pouvoir, Vengeance", "1"];
  const note = ["Astuce : Genres / Tropes / Themes acceptent plusieurs valeurs séparées par une virgule."];
  const ws = XLSX.utils.aoa_to_sheet([headers, example, [], note]);
  ws["!cols"] = headers.map(() => ({ wch: 22 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Modèle Lisoria");
  XLSX.writeFile(wb, "modele-import-lisoria.xlsx");
};

export function ExcelImport() {
  const db = useFirestore();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [excelData, setExcelData] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState("");
  const [asking, setAsking] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(worksheet);
        setExcelData(json);
        setResult("");
        toast({ title: "Fichier prêt", description: `${json.length} lignes détectées.` });
      } catch {
        toast({ variant: "destructive", title: "Erreur de lecture", description: "Format Excel invalide." });
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const importToFirestore = async () => {
    if (!db || excelData.length === 0) return;
    setIsProcessing(true);
    setProgress(0);
    let success = 0; let errors = 0;
    for (let i = 0; i < excelData.length; i++) {
      const row = excelData[i];
      try {
        const title = getField(row, "title", "titre");
        const authorStr = getField(row, "authors", "auteurs", "auteur") || "Inconnu";
        if (!title) { errors++; continue; }
        const isbn13 = cleanIsbnValue(getField(row, "isbn13", "isbn"));
        const bookId = isbn13 || stableBookKey(title.toString(), authorStr.toString());
        const masterBookRef = doc(db, "masterBooks", bookId);
        const existingSnap = await getDoc(masterBookRef);
        const existing: any = existingSnap.exists() ? existingSnap.data() : {};
        const keepText = (incoming: string, current: any) => (incoming && incoming.trim()) ? incoming : (current ?? "");
        const keepArray = (incoming: string[], current: any) => (incoming && incoming.length) ? incoming : (Array.isArray(current) ? current : []);
        const keepNumber = (incoming: number, current: any) => incoming > 0 ? incoming : (current ?? 0);
        const excelGenres = getField(row, "genres").split(",").map((s: string) => s.trim()).filter(Boolean);
        const excelTropes = getField(row, "tropes").split(",").map((s: string) => s.trim()).filter(Boolean);
        const excelThemes = getField(row, "themes").split(",").map((s: string) => s.trim()).filter(Boolean);
        const bookData = {
          title: keepText(title.toString(), existing.title),
          subtitle: keepText(getField(row, "subtitle", "soustitre", "sous-titre"), existing.subtitle),
          author: keepText(authorStr.toString(), existing.author),
          translator: keepText(normalizeContributor(getField(row, "translator", "traducteur", "contributeur")), existing.translator),
          isbn13: keepText(isbn13, existing.isbn13),
          isbn10: keepText(cleanIsbnValue(getField(row, "isbn10")), existing.isbn10),
          publisher: keepText(getField(row, "publisher", "editeur", "éditeur"), existing.publisher),
          collection: keepText(getField(row, "collection"), existing.collection),
          publishedDate: keepText(getField(row, "publisheddate", "datepublication", "date", "annee", "année"), existing.publishedDate),
          language: keepText(getField(row, "language", "langue"), existing.language) || "Français",
          pageCount: keepNumber(parseInt(getField(row, "pagecount", "pages") || "0"), existing.pageCount),
          cover: keepText(getField(row, "cover", "couverture"), existing.cover),
          description: keepText(getField(row, "description"), existing.description),
          genres: keepArray(excelGenres, existing.genres),
          tropes: keepArray(excelTropes, existing.tropes),
          themes: keepArray(excelThemes, existing.themes),
          series: keepText(getField(row, "series", "serie", "série"), existing.series),
          volume: keepText(getField(row, "volume", "tome"), existing.volume),
          updatedAt: serverTimestamp(),
          source: existing.source || "excel-import",
        };
        await setDoc(masterBookRef, bookData, { merge: true });
        if (bookData.publisher) {
          const pubId = slugify(bookData.publisher);
          await setDoc(doc(db, "publishers", pubId), { name: bookData.publisher, slug: pubId, updatedAt: serverTimestamp() }, { merge: true });
        }
        const actualAuthors = bookData.author.split(",").map((s: string) => s.trim()).filter(Boolean);
        for (const authName of actualAuthors) {
          const authId = authorKey(authName);
          await setDoc(doc(db, "authors", authId), { name: authName, slug: authId, works: arrayUnion(bookData.title), bookIds: arrayUnion(bookId), updatedAt: serverTimestamp() }, { merge: true });
        }
        success++;
      } catch (err) { console.error("Row import error:", err); errors++; }
      if ((i + 1) % 10 === 0 || i === excelData.length - 1) {
        setProgress(Math.round(((i + 1) / excelData.length) * 100));
      }
    }
    setIsProcessing(false);
    setResult(`${success} livre(s) ajouté(s) ou mis à jour, ${errors} échec(s).`);
    setExcelData([]);
  };

  return (
    <Panel className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#5c5148]">Fichier .xlsx, .xls ou .csv. Une case vide ne remplace jamais une information existante.</p>
        <div className="flex flex-wrap gap-2">
          <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept=".xlsx,.xls,.csv" />
          <Btn onClick={downloadTemplate}>Modèle vierge</Btn>
          <Btn variant="dark" onClick={() => fileInputRef.current?.click()} disabled={isProcessing}>Choisir un fichier</Btn>
        </div>
      </div>

      {excelData.length > 0 && !isProcessing && (
        <>
          <p className="font-semibold">Aperçu des 20 premières lignes sur {excelData.length}</p>
          <ScrollBox className="max-h-[400px] rounded-lg border border-[#e4dbd0]">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="sticky top-0 bg-[#f4ece2]">
                <tr>
                  {["ISBN", "Titre", "Auteur(s)", "Éditeur", "Genres"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {excelData.slice(0, 20).map((row, i) => (
                  <tr key={i} className="border-t border-[#efe7dd]">
                    <td className="px-3 py-2 font-mono text-xs">{getField(row, "isbn13", "isbn") || "-"}</td>
                    <td className="px-3 py-2">{getField(row, "title", "titre")}</td>
                    <td className="px-3 py-2">{getField(row, "authors", "auteurs", "auteur")}</td>
                    <td className="px-3 py-2">{getField(row, "publisher", "editeur", "éditeur")}</td>
                    <td className="px-3 py-2">{getField(row, "genres") || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollBox>
          <div className="flex flex-wrap justify-end gap-2">
            <Btn onClick={() => setExcelData([])}>Annuler</Btn>
            <Btn variant="dark" onClick={() => setAsking(true)}>Importer {excelData.length} lignes</Btn>
          </div>
        </>
      )}
      {isProcessing && (
        <div className="space-y-2">
          <p role="status">Importation en cours… {progress} % (reste sur cette page)</p>
          <Progress value={progress} className="h-2 bg-[#f4ece2]" />
        </div>
      )}
      {result && <p role="status" className="text-[#7a5436]">{result}</p>}

      <ConfirmModal
        open={asking}
        onClose={() => setAsking(false)}
        onConfirm={importToFirestore}
        title="Importer ce fichier ?"
        description={`${excelData.length} lignes seront ajoutées au catalogue ou le mettront à jour.`}
        confirmLabel="Importer"
      />
    </Panel>
  );
}
