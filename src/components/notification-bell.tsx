"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFirestore, useUser } from "@/firebase";
import {
  collection, query, where, limit, onSnapshot, type Query,
  doc, updateDoc, writeBatch, arrayUnion,
} from "firebase/firestore";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MaskIcon } from "@/components/mask-icon";
import { BookHeart, Sparkles, Rocket, ArrowRight, MessageCircleHeart, UserPlus, Mail } from "lucide-react";
import { PushToggle } from "@/components/push-toggle";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

/**
 * Centre de notifications (cloche) — trois types possibles :
 * - "book_added" : un livre que la lectrice avait signalé comme
 *   introuvable vient d'être ajouté à la base (voir missing-book-reports-queue.tsx).
 * - "upcoming_release" : nouvelle actualité publiée d'un auteur/éditeur suivi
 *   (voir /api/admin/notify-actuality-followers).
 * - "app_update" : annonce de mise à jour de l'application, diffusée à
 *   tout le monde par l'administratrice (voir AppUpdateBroadcaster).
 * - "reco_answer" / "new_follower" : événements du Lounge, créés par la
 *   personne concernée (voir notifyUser dans lib/salon.ts).
 * - "admin_reply" : réponse de l'équipe à un message (voir admin-messagerie.tsx).
 *
 * Temps réel : les deux écoutes sont des onSnapshot ; toute notification qui
 * arrive après le premier chargement déclenche aussi un pop-up (toast).
 *
 * Deux formes de document dans la collection `notifications` :
 * - Personnel (book_added, upcoming_release) : targetUid + read (booléen).
 * - Diffusion (app_update) : broadcast=true + readBy (tableau d'UID).
 * On écoute les deux requêtes séparément plutôt qu'un OR Firestore, pour
 * éviter tout souci d'index composite.
 */

type NotifDoc = {
  id: string;
  type: "book_added" | "upcoming_release" | "app_update" | "reco_answer" | "new_follower" | "admin_reply";
  title: string;
  body: string;
  link?: string;
  createdAt?: any;
  targetUid?: string;
  broadcast?: boolean;
  read?: boolean;
  readBy?: string[];
};

const TYPE_META: Record<NotifDoc["type"], { icon: any; className: string }> = {
  book_added: { icon: BookHeart, className: "bg-emerald-500/10 text-emerald-600" },
  upcoming_release: { icon: Sparkles, className: "bg-purple-500/10 text-purple-600" },
  app_update: { icon: Rocket, className: "bg-amber-500/10 text-amber-600" },
  reco_answer: { icon: MessageCircleHeart, className: "bg-rose-500/10 text-rose-600" },
  new_follower: { icon: UserPlus, className: "bg-sky-500/10 text-sky-600" },
  admin_reply: { icon: Mail, className: "bg-rose-500/10 text-rose-600" },
};

export function NotificationBell() {
  const db = useFirestore();
  const { user } = useUser();
  const router = useRouter();
  const { toast } = useToast();
  const toastRef = useRef<(n: NotifDoc) => void>(() => {});
  const [personal, setPersonal] = useState<NotifDoc[]>([]);
  const [broadcast, setBroadcast] = useState<NotifDoc[]>([]);
  const [open, setOpen] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState<NotifDoc | null>(null);

  // Pop-up à l'arrivée d'une notification (jamais pour celles déjà là au chargement).
  toastRef.current = (n) => {
    const link = n.link;
    toast({
      title: n.title,
      description: n.body,
      action: link ? <ToastAction altText="Voir" onClick={() => router.push(link)}>Voir</ToastAction> : undefined,
    });
  };

  useEffect(() => {
    if (!db || !user) return;
    const listen = (q: Query, set: (l: NotifDoc[]) => void, label: string) => {
      let ready = false;
      return onSnapshot(
        q,
        (snap) => {
          set(snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) } as NotifDoc)));
          if (ready) {
            snap.docChanges().forEach((c) => {
              if (c.type !== "added" || c.doc.metadata.hasPendingWrites) return;
              const n = { id: c.doc.id, ...(c.doc.data() as object) } as NotifDoc;
              const seen = n.broadcast ? (n.readBy || []).includes(user.uid) : !!n.read;
              if (!seen) toastRef.current(n);
            });
          }
          ready = true;
        },
        (err) => console.error(`Notifications ${label} Error:`, err)
      );
    };
    const unsubPersonal = listen(
      query(collection(db, "notifications"), where("targetUid", "==", user.uid), limit(100)),
      setPersonal, "Personal"
    );
    const unsubBroadcast = listen(
      query(collection(db, "notifications"), where("broadcast", "==", true), limit(100)),
      setBroadcast, "Broadcast"
    );
    return () => { unsubPersonal(); unsubBroadcast(); };
  }, [db, user]);

  const all = useMemo(() => {
    // Une fois lue (individuellement ou via "Tout marquer lu"), une
    // notification disparaît de la liste plutôt que de s'y accumuler —
    // demandé explicitement, la cloche ne sert que ce qui reste à voir.
    if (!user) return [];
    return [...personal, ...broadcast]
      .filter((n) => (n.broadcast ? !(n.readBy || []).includes(user.uid) : !n.read))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  }, [personal, broadcast, user]);

  const unreadCount = useMemo(() => {
    if (!user) return 0;
    const unreadPersonal = personal.filter((n) => !n.read).length;
    const unreadBroadcast = broadcast.filter((n) => !(n.readBy || []).includes(user.uid)).length;
    return unreadPersonal + unreadBroadcast;
  }, [personal, broadcast, user]);

  const markRead = async (n: NotifDoc) => {
    if (!db || !user) return;
    try {
      if (n.broadcast) {
        if ((n.readBy || []).includes(user.uid)) return;
        await updateDoc(doc(db, "notifications", n.id), { readBy: arrayUnion(user.uid) });
      } else if (!n.read) {
        await updateDoc(doc(db, "notifications", n.id), { read: true });
      }
    } catch (err) {
      console.error("Mark Notification Read Error:", err);
    }
  };

  const markAllRead = async () => {
    if (!db || !user) return;
    try {
      const batch = writeBatch(db);
      personal.filter((n) => !n.read).forEach((n) => batch.update(doc(db, "notifications", n.id), { read: true }));
      broadcast.filter((n) => !(n.readBy || []).includes(user.uid)).forEach((n) =>
        batch.update(doc(db, "notifications", n.id), { readBy: arrayUnion(user.uid) })
      );
      await batch.commit();
    } catch (err) {
      console.error("Mark All Notifications Read Error:", err);
    }
  };

  const handleClick = (n: NotifDoc) => {
    markRead(n);
    setOpen(false);
    // Laisser le Popover finir sa fermeture avant d'ouvrir la Dialog : les
    // deux se battent sinon pour le verrou pointer-events sur <body> que
    // Radix pose pendant qu'un overlay est ouvert, et la page entière
    // reste bloquée (plus aucun clic possible) une fois l'animation finie.
    setTimeout(() => setSelectedNotif(n), 150);
  };

  const goToLink = () => {
    if (!selectedNotif?.link) return;
    const link = selectedNotif.link;
    setSelectedNotif(null);
    router.push(link);
  };

  if (!user) return null;

  return (
    <>
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="relative flex items-center gap-1.5 pl-3 pr-3.5 py-2 rounded-full hover:bg-white/60 transition-colors text-muted-foreground hover:text-primary"
          title="Notifications"
        >
          <MaskIcon src="/icons/nav/notification.svg" className="h-7 w-7" />
          <span className="hidden 2xl:inline text-[11px] font-bold uppercase tracking-widest">News</span>
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[calc(100vw-2rem)] max-w-[340px] p-0 bg-white/95 backdrop-blur-xl border-none shadow-xl rounded-2xl overflow-hidden"
        align="end"
        collisionPadding={16}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-primary/5">
          <p className="font-headline italic text-lg">Notifications</p>
          {unreadCount > 0 && (
            <button onClick={markAllRead} className="text-[10px] font-bold uppercase tracking-wide text-primary/50 hover:text-primary">
              Tout marquer lu
            </button>
          )}
        </div>
        <ScrollArea className="max-h-96">
          {all.length === 0 ? (
            <p className="text-sm italic opacity-50 text-center py-10 px-5">Rien pour l'instant.</p>
          ) : (
            <div className="p-2 space-y-1">
              {all.map((n) => {
                const meta = TYPE_META[n.type] || TYPE_META.app_update;
                const Icon = meta.icon;
                return (
                  <button
                    key={n.id}
                    onClick={() => handleClick(n)}
                    className="w-full flex items-start gap-3 p-3 rounded-xl text-left transition-colors hover:bg-primary/5 bg-primary/[0.03]"
                  >
                    <div className={cn("h-9 w-9 rounded-full flex items-center justify-center shrink-0", meta.className)}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm italic leading-snug font-semibold text-primary">
                        {n.title}
                      </p>
                      {n.body && <p className="text-xs opacity-60 leading-snug line-clamp-2">{n.body}</p>}
                      {n.createdAt?.toDate && (
                        <p className="text-[9px] opacity-40 uppercase tracking-wide">
                          {n.createdAt.toDate().toLocaleDateString("fr-FR")}
                        </p>
                      )}
                    </div>
                    <span className="h-2 w-2 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </ScrollArea>
        <PushToggle />
      </PopoverContent>
    </Popover>
      <Dialog open={!!selectedNotif} onOpenChange={(v) => { if (!v) setSelectedNotif(null); }}>
        <DialogContent className="glass-card border-none max-w-md bg-white/95 backdrop-blur-3xl p-8">
          {selectedNotif && (() => {
            const meta = TYPE_META[selectedNotif.type] || TYPE_META.app_update;
            const Icon = meta.icon;
            return (
              <>
                <DialogHeader>
                  <div className={cn("h-12 w-12 rounded-full flex items-center justify-center mb-2", meta.className)}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <DialogTitle className="font-headline text-2xl italic">{selectedNotif.title}</DialogTitle>
                </DialogHeader>
                <ScrollArea className="max-h-[50vh] pr-3">
                  <p className="text-sm italic leading-relaxed whitespace-pre-line">{selectedNotif.body}</p>
                </ScrollArea>
                {selectedNotif.createdAt?.toDate && (
                  <p className="text-[10px] opacity-40 uppercase tracking-wide">
                    {selectedNotif.createdAt.toDate().toLocaleDateString("fr-FR")}
                  </p>
                )}
                {selectedNotif.link && (
                  <Button onClick={goToLink} className="w-full h-11 rounded-xl italic font-headline bg-primary">
                    Voir <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                )}
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </>
  );
}
