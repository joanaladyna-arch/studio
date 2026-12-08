"use client";

import { useEffect, useState } from "react";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { useFirestore } from "@/firebase";
import { navItems } from "@/components/navigation";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Btn, FIELD, Panel } from "@/components/bureau/ui";
import { cn } from "@/lib/utils";

/** Renommer ou masquer les rubriques du menu des lectrices. */
export function AppMenuSettings() {
  const db = useFirestore();
  const { toast } = useToast();
  const [overrides, setOverrides] = useState<Record<string, { label?: string; visible?: boolean }> | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!db) return;
    getDoc(doc(db, "config", "navigation"))
      .then((snap) => setOverrides(snap.data()?.items || {}))
      .catch((err) => {
        console.error("Load Nav Config Error:", err);
        toast({ variant: "destructive", title: "Menu illisible, recharge la page" });
      });
  }, [db, toast]);

  const patch = (id: string, next: { label?: string; visible?: boolean }) =>
    setOverrides((prev) => ({ ...prev, [id]: { ...prev?.[id], ...next } }));

  const save = async () => {
    if (!db || !overrides) return;
    setSaving(true);
    try {
      await setDoc(doc(db, "config", "navigation"), { items: overrides, updatedAt: serverTimestamp() }, { merge: true });
      toast({ title: "Menu mis à jour" });
    } catch {
      toast({ variant: "destructive", title: "Erreur d'enregistrement" });
    } finally {
      setSaving(false);
    }
  };

  if (!overrides) return <p className="italic text-[#5c5148]">Chargement…</p>;

  return (
    <Panel>
      <ul>
        {navItems.map((item) => {
          const override = overrides[item.id];
          const visible = override?.visible !== false;
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-4 border-b border-[#efe7dd] px-5 py-3">
              <input
                value={override?.label ?? item.label}
                onChange={(e) => patch(item.id, { label: e.target.value })}
                placeholder={item.label}
                aria-label={`Nom de la rubrique ${item.label}`}
                className={cn(FIELD, "min-w-[180px] flex-1", !visible && "opacity-50")}
              />
              <span className="w-32 text-[13px] text-[#5c5148]">{item.href}</span>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <Switch checked={visible} onCheckedChange={(v) => patch(item.id, { visible: v })} />
                {visible ? "Visible" : "Masquée"}
              </label>
            </li>
          );
        })}
      </ul>
      <div className="flex justify-end p-4">
        <Btn variant="dark" onClick={save} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer le menu"}</Btn>
      </div>
    </Panel>
  );
}
