"use client";

import { useEffect, useMemo, useState } from "react";
import { useFirestore, useUser } from "@/firebase";
import { addDoc, collection, getDocs, doc, updateDoc, query, orderBy, serverTimestamp } from "firebase/firestore";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Btn, Modal, Panel, Pill, ScrollBox, FIELD } from "@/components/bureau/ui";
import { cn } from "@/lib/utils";

/**
 * Boîte de réception des messages envoyés par les lectrices (bouton
 * enveloppe sur leur page Profil). "Supprimé" est un statut, pas un
 * effacement réel — le message reste consultable, comme une corbeille.
 * La réponse arrive dans la cloche de la lectrice (type "admin_reply").
 */

type MessageStatus = "unread" | "read" | "archived" | "deleted";

const STATUSES: { id: MessageStatus; label: string }[] = [
  { id: "unread", label: "Non lus" },
  { id: "read", label: "Lus" },
  { id: "archived", label: "Archivés" },
  { id: "deleted", label: "Corbeille" },
];

const TYPE_LABELS: Record<string, string> = {
  actualite: "Actualité manquante",
  livre: "Livre manquant",
  autre: "Autre",
};

export function AdminMessagerie({ showEmail = false, onChanged }: { showEmail?: boolean; onChanged?: () => void }) {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const [messages, setMessages] = useState<any[] | null>(null);
  const [activeTab, setActiveTab] = useState<MessageStatus>("unread");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<any | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!db) return;
    getDocs(query(collection(db, "adminMessages"), orderBy("createdAt", "desc")))
      .then((snap) => setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() } as any))))
      .catch((err) => {
        console.error("Load Admin Messages Error:", err);
        setMessages([]);
      });
  }, [db]);

  const counts = useMemo(() => {
    const c: Record<MessageStatus, number> = { unread: 0, read: 0, archived: 0, deleted: 0 };
    (messages || []).forEach((m) => {
      const s = (m.status || "unread") as MessageStatus;
      if (c[s] !== undefined) c[s]++;
    });
    return c;
  }, [messages]);

  const filtered = (messages || []).filter((m) => (m.status || "unread") === activeTab);

  const setStatus = async (id: string, status: MessageStatus) => {
    if (!db) return;
    setUpdatingId(id);
    try {
      await updateDoc(doc(db, "adminMessages", id), { status, updatedAt: new Date() });
      setMessages((prev) => (prev || []).map((m) => (m.id === id ? { ...m, status } : m)));
      onChanged?.();
    } catch (err) {
      console.error("Update Message Status Error:", err);
      toast({ variant: "destructive", title: "Changement non enregistré" });
    } finally {
      setUpdatingId(null);
    }
  };

  const sendReply = async () => {
    const text = reply.trim();
    if (!db || !user || !replyTo?.userId || !text) return;
    setSending(true);
    try {
      const ref = await addDoc(collection(db, "notifications"), {
        type: "admin_reply",
        title: "Réponse de Lisoria",
        body: text,
        targetUid: replyTo.userId,
        fromUid: user.uid,
        read: false,
        createdAt: serverTimestamp(),
      });
      // La notification sur le téléphone est un plus : son échec ne bloque rien.
      user.getIdToken()
        .then((token) =>
          fetch("/api/push/notify", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ notificationId: ref.id }),
          })
        )
        .catch((err) => console.error("Push Reply Error:", err));
      const id = replyTo.id;
      setReplyTo(null);
      setReply("");
      toast({ title: "Réponse envoyée", description: "Elle apparaît dans la cloche de la lectrice." });
      await updateDoc(doc(db, "adminMessages", id), { status: "read", reply: text, repliedAt: serverTimestamp() });
      setMessages((prev) => (prev || []).map((m) => (m.id === id ? { ...m, status: "read", reply: text } : m)));
      onChanged?.();
    } catch (err) {
      console.error("Send Reply Error:", err);
      toast({ variant: "destructive", title: "Réponse non envoyée", description: "Les règles Firebase l'autorisent-elles ?" });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={activeTab === s.id}
            onClick={() => setActiveTab(s.id)}
            className={cn(
              "min-h-11 rounded-lg px-4 text-sm",
              activeTab === s.id ? "bg-[#19232e] text-white" : "border border-[#cfc3b5] bg-white"
            )}
          >
            {s.label} ({counts[s.id]})
          </button>
        ))}
      </div>

      <Panel>
        {messages === null ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin opacity-40" /></div>
        ) : filtered.length === 0 ? (
          <p className="p-8 text-center italic text-[#5c5148]">Aucun message dans cette catégorie.</p>
        ) : (
          <ScrollBox>
            <ul>
              {filtered.map((m) => (
                <li key={m.id} className="space-y-2 border-b border-[#efe7dd] p-5 last:border-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Pill>{TYPE_LABELS[m.type] || TYPE_LABELS.autre}</Pill>
                    <span className="text-[13px] text-[#5c5148]">
                      {m.userName || "Lectrice"}
                      {showEmail && m.userEmail ? ` · ${m.userEmail}` : ""}
                      {m.createdAt?.toDate ? ` · ${m.createdAt.toDate().toLocaleDateString("fr-FR")}` : ""}
                    </span>
                  </div>
                  <p className="whitespace-pre-line leading-relaxed">{m.content}</p>
                  {m.reply && (
                    <p className="whitespace-pre-line rounded-lg bg-[#f4ece2] px-3 py-2 text-sm">Ta réponse : {m.reply}</p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {m.userId && (
                      <Btn variant="dark" onClick={() => { setReplyTo(m); setReply(""); }}>Répondre</Btn>
                    )}
                    {activeTab === "unread" && (
                      <Btn disabled={updatingId === m.id} onClick={() => setStatus(m.id, "read")}>Marquer lu</Btn>
                    )}
                    {activeTab !== "archived" && activeTab !== "deleted" && (
                      <Btn disabled={updatingId === m.id} onClick={() => setStatus(m.id, "archived")}>Archiver</Btn>
                    )}
                    {activeTab !== "deleted" ? (
                      <Btn variant="danger" disabled={updatingId === m.id} onClick={() => setStatus(m.id, "deleted")}>Mettre à la corbeille</Btn>
                    ) : (
                      <Btn disabled={updatingId === m.id} onClick={() => setStatus(m.id, "unread")}>Restaurer</Btn>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </ScrollBox>
        )}
      </Panel>

      <Modal
        open={!!replyTo}
        onClose={() => setReplyTo(null)}
        title={`Répondre à ${replyTo?.userName || "cette lectrice"}`}
        description="Ta réponse arrive dans sa cloche, dans l'application."
        className="max-w-lg"
      >
        <p className="bureau-scroll max-h-32 overflow-auto whitespace-pre-line rounded-lg bg-[#f4ece2] p-3 text-sm">{replyTo?.content}</p>
        <textarea
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          rows={5}
          maxLength={600}
          aria-label="Ta réponse"
          className={cn(FIELD, "w-full py-2")}
        />
        <div className="flex justify-end gap-2">
          <Btn onClick={() => setReplyTo(null)}>Annuler</Btn>
          <Btn variant="dark" onClick={sendReply} disabled={sending || !reply.trim()}>
            {sending ? "Envoi…" : "Envoyer"}
          </Btn>
        </div>
      </Modal>
    </div>
  );
}
