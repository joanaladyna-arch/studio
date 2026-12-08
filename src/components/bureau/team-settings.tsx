"use client";

import { useCallback, useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { useFirestore } from "@/firebase";
import { useToast } from "@/hooks/use-toast";
import { useBureau } from "@/components/bureau/data";
import { Btn, ConfirmModal, FIELD, Modal, Panel, Pill, ScrollBox } from "@/components/bureau/ui";
import { adminEmailKey, ROLE_LABELS, type AdminRole } from "@/lib/admin-roles";
import { ADMIN_EMAILS, cn } from "@/lib/utils";

/** L'équipe d'administration : collection `admins`, un document par adresse. */

type Member = { email: string; role: AdminRole };

const RULES_HINT = "Publie d'abord les nouvelles règles Firebase.";

const RIGHTS: [string, boolean, boolean][] = [
  ["Messages, citations, éditeurs, livres manquants", true, false],
  ["Actualités et captures d'écran", true, false],
  ["Fiches, doublons, genres et outils", false, true],
  ["Comptes des lectrices, annonces, réglages", false, false],
];

export function TeamSettings() {
  const db = useFirestore();
  const { toast } = useToast();
  const { readers, loadReaders } = useBureau();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AdminRole>("moderation");
  const [removing, setRemoving] = useState<Member | null>(null);

  const load = useCallback(() => {
    if (!db) return;
    getDocs(collection(db, "admins"))
      .then((snap) => {
        setMembers(snap.docs.map((d) => ({ email: d.id, role: d.data().role as AdminRole })));
        setBlocked(false);
      })
      .catch((err) => {
        console.error("Load Team Error:", err);
        setMembers([]);
        setBlocked(true);
      });
  }, [db]);

  useEffect(() => {
    load();
    loadReaders();
  }, [load, loadReaders]);

  const hasAccount = (address: string) => readers?.list.some((r) => adminEmailKey(r.email) === address);

  const fail = (err: unknown) => {
    console.error("Team Error:", err);
    toast({ variant: "destructive", title: "Non enregistré", description: RULES_HINT });
  };

  const invite = async () => {
    const key = adminEmailKey(email);
    if (!db || !/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(key)) {
      toast({ variant: "destructive", title: "Adresse e-mail incorrecte" });
      return;
    }
    if (ADMIN_EMAILS.includes(key)) {
      toast({ title: "Cette adresse est déjà la propriétaire" });
      return;
    }
    try {
      await setDoc(doc(db, "admins", key), { email: key, role, addedAt: serverTimestamp() });
      setInviting(false);
      setEmail("");
      toast({ title: "Ajoutée à l'équipe", description: "Aucun e-mail n'est envoyé : préviens la personne toi-même." });
      load();
    } catch (err) {
      fail(err);
    }
  };

  const changeRole = async (member: Member, next: AdminRole) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, "admins", member.email), { role: next });
      load();
    } catch (err) {
      fail(err);
    }
  };

  const remove = async () => {
    if (!db || !removing) return;
    try {
      await deleteDoc(doc(db, "admins", removing.email));
      load();
    } catch (err) {
      fail(err);
    }
  };

  const roleOptions = (["moderation", "catalogue"] as AdminRole[]).map((r) => (
    <option key={r} value={r}>{ROLE_LABELS[r]}</option>
  ));

  return (
    <div className="space-y-4">
      {blocked && <p role="alert" className="rounded-lg bg-[#f1d6de] px-4 py-3 text-sm text-[#7d3450]">{RULES_HINT}</p>}
      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-[#efe7dd] px-5 py-3">
          <h2 className="flex-1 font-headline text-xl">Équipe</h2>
          <Btn variant="dark" onClick={() => setInviting(true)}>+ Inviter</Btn>
        </div>
        <ScrollBox className="max-h-[420px]">
          <ul>
            <li className="flex flex-wrap items-center gap-3 px-5 py-3">
              <span className="min-w-[220px] flex-1">{ADMIN_EMAILS[0]}</span>
              <Pill tone="dark">{ROLE_LABELS.owner}</Pill>
            </li>
            {(members || []).map((m) => (
              <li key={m.email} className="flex flex-wrap items-center gap-3 border-t border-[#efe7dd] px-5 py-3">
                <span className="min-w-[220px] flex-1 break-all">{m.email}</span>
                {readers && (hasAccount(m.email) ? <Pill tone="green">compte créé</Pill> : <Pill tone="rose">pas encore de compte</Pill>)}
                <select
                  aria-label={`Rôle de ${m.email}`}
                  value={m.role}
                  onChange={(e) => changeRole(m, e.target.value as AdminRole)}
                  className={FIELD}
                >
                  {roleOptions}
                </select>
                <Btn variant="danger" onClick={() => setRemoving(m)}>Retirer</Btn>
              </li>
            ))}
          </ul>
        </ScrollBox>
      </Panel>

      <Panel className="bureau-scroll overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="bg-[#f4ece2]">
            <tr>
              <th className="px-4 py-3 font-semibold">Qui peut faire quoi</th>
              <th className="px-4 py-3 font-semibold">{ROLE_LABELS.owner}</th>
              <th className="px-4 py-3 font-semibold">{ROLE_LABELS.moderation}</th>
              <th className="px-4 py-3 font-semibold">{ROLE_LABELS.catalogue}</th>
            </tr>
          </thead>
          <tbody>
            {RIGHTS.map(([label, moderation, catalogue]) => (
              <tr key={label} className="border-t border-[#efe7dd]">
                <td className="px-4 py-2">{label}</td>
                {[true, moderation, catalogue].map((yes, i) => (
                  <td key={i} className="px-4 py-2">{yes ? "Oui" : "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <Modal
        open={inviting}
        onClose={() => setInviting(false)}
        title="Inviter dans l'équipe"
        description="Aucun e-mail n'est envoyé. Demande à la personne de créer son compte Lisoria avec cette adresse (de préférence avec Google), puis d'ouvrir lisoria-app.com/admin."
        className="max-w-md"
      >
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Adresse e-mail"
          aria-label="Adresse e-mail"
          className={cn(FIELD, "w-full")}
        />
        <select aria-label="Rôle" value={role} onChange={(e) => setRole(e.target.value as AdminRole)} className={cn(FIELD, "w-full")}>
          {roleOptions}
        </select>
        <div className="flex justify-end gap-2">
          <Btn onClick={() => setInviting(false)}>Annuler</Btn>
          <Btn variant="dark" onClick={invite} disabled={!email.trim()}>Ajouter</Btn>
        </div>
      </Modal>

      <ConfirmModal
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        title="Retirer de l'équipe ?"
        description={`${removing?.email || ""} n'aura plus accès au Bureau. Son compte de lectrice ne change pas.`}
        confirmLabel="Retirer"
      />
    </div>
  );
}
