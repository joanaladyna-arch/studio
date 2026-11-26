"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

// Le jeton des alertes sur l'appareil n'est pas effacé ici : il reste valable
// côté serveur, il se retire depuis la cloche (« Alertes sur cet appareil »).
const KEEP = new Set(["lisoria-fcm-token"]);

function clearStore(store: Storage): number {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k && k.startsWith("lisoria") && !KEEP.has(k)) keys.push(k);
  }
  keys.forEach((k) => store.removeItem(k));
  return keys.length;
}

export function ClearLocalDataButton() {
  const { toast } = useToast();
  const [done, setDone] = useState(false);

  const clear = () => {
    let n = 0;
    try { n += clearStore(window.localStorage); } catch { /* stockage indisponible */ }
    try { n += clearStore(window.sessionStorage); } catch { /* stockage indisponible */ }
    setDone(true);
    toast({ title: "Préférences effacées", description: n ? "Les réglages enregistrés sur cet appareil ont été supprimés." : "Rien n'était enregistré sur cet appareil." });
  };

  return (
    <Button type="button" variant="outline" onClick={clear} className="rounded-full">
      {done ? "Préférences effacées" : "Effacer les préférences enregistrées sur cet appareil"}
    </Button>
  );
}
