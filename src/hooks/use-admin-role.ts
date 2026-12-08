"use client";

import { useCallback, useEffect, useState } from "react";
import { useUser } from "@/firebase";
import { ADMIN_EMAILS } from "@/lib/utils";
import type { AdminRole } from "@/lib/admin-roles";

/**
 * Rôle de la personne connectée dans le Bureau.
 * `needsVerification` : elle est invitée mais n'a pas encore confirmé son
 * adresse e-mail.
 */
export function useAdminRole() {
  const { user, loading: userLoading } = useUser();
  const [state, setState] = useState<{ role: AdminRole | null; needsVerification: boolean; loading: boolean; uid: string }>({
    role: null,
    needsVerification: false,
    loading: true,
    uid: "",
  });
  const [round, setRound] = useState(0);

  useEffect(() => {
    const done = (role: AdminRole | null, needsVerification = false) =>
      setState({ role, needsVerification, loading: false, uid: user?.uid || "" });
    if (!user) {
      done(null);
      return;
    }
    if (user.email && ADMIN_EMAILS.includes(user.email)) {
      done("owner");
      return;
    }
    let cancelled = false;
    // Demandé au serveur : aucune lecture Firestore côté lectrice.
    user
      .getIdToken()
      .then((token) => fetch("/api/admin/me", { headers: { Authorization: `Bearer ${token}` } }))
      .then((res: Response) => (res.ok ? res.json() : null))
      .then((data: any) => {
        if (!cancelled) done(data?.role || null, !!data?.needsVerification);
      })
      .catch(() => {
        if (!cancelled) done(null);
      });
    return () => {
      cancelled = true;
    };
  }, [user, round]);

  const refresh = useCallback(() => setRound((n) => n + 1), []);
  // Tant que le rôle ne concerne pas la personne actuelle, on attend.
  const stale = userLoading || (!!user && state.uid !== user.uid);
  return { role: stale ? null : state.role, needsVerification: !stale && state.needsVerification, loading: stale || state.loading, refresh };
}
