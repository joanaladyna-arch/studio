"use client";

import { useEffect, useState } from "react";
import { useFirestore } from "@/firebase";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Btn, ConfirmModal, Panel } from "@/components/bureau/ui";
import type { Maintenance } from "@/lib/maintenance";

export type Task = { id: string; name: string; description: string; run: Maintenance };

type State = { running?: boolean; percent?: number; result?: string };

/** Liste d'outils lancés un par un, après confirmation. */
export function MaintenanceList({ tasks }: { tasks: Task[] }) {
  const db = useFirestore();
  const { toast } = useToast();
  const [states, setStates] = useState<Record<string, State>>({});
  const [asking, setAsking] = useState<Task | null>(null);
  const busy = Object.values(states).some((s) => s.running);

  // Quitter la page interrompt l'outil en cours : on prévient.
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const patch = (id: string, next: State) => setStates((prev) => ({ ...prev, [id]: { ...prev[id], ...next } }));

  const start = async (task: Task) => {
    if (!db) return;
    patch(task.id, { running: true, percent: 0, result: undefined });
    try {
      const result = await task.run(db, (percent) => patch(task.id, { percent }));
      patch(task.id, { running: false, result });
      toast({ title: "Terminé", description: result });
    } catch (err) {
      console.error("Maintenance Error:", task.id, err);
      patch(task.id, { running: false, result: `Échec : ${(err as any)?.message || "erreur inconnue"}` });
      toast({ variant: "destructive", title: "Échec", description: task.name });
    }
  };

  return (
    <Panel>
      {busy && (
        <p role="status" className="border-b border-[#efe7dd] bg-[#f1d6de] px-5 py-2 text-sm text-[#7d3450]">
          Reste sur cette page jusqu'à la fin.
        </p>
      )}
      <ul>
        {tasks.map((task) => {
          const state = states[task.id] || {};
          return (
            <li key={task.id} className="space-y-2 border-b border-[#efe7dd] px-5 py-4 last:border-0">
              <div className="flex flex-wrap items-center gap-4">
                <div className="min-w-[220px] flex-1">
                  <strong className="font-semibold">{task.name}</strong>
                  <p className="text-sm text-[#5c5148]">{task.description}</p>
                </div>
                <Btn onClick={() => setAsking(task)} disabled={busy}>
                  {state.running ? `${state.percent || 0} %` : "Lancer"}
                </Btn>
              </div>
              {state.running && <Progress value={state.percent || 0} className="h-2 bg-[#f4ece2]" />}
              {state.result && <p role="status" className="text-sm text-[#7a5436]">{state.result}</p>}
            </li>
          );
        })}
      </ul>
      <ConfirmModal
        open={!!asking}
        onClose={() => setAsking(null)}
        onConfirm={() => asking && start(asking)}
        title={asking?.name || ""}
        description={`${asking?.description || ""} Le catalogue est modifié directement.`}
        confirmLabel="Lancer"
      />
    </Panel>
  );
}
