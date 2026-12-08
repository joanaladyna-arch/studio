"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { collection, getDocs } from "firebase/firestore";
import { useFirestore } from "@/firebase";
import type { AdminRole } from "@/lib/admin-roles";

/** Données partagées entre les pages du Bureau, lues une seule fois. */

export type Counts = { messages: number; missing: number; quotes: number; publishers: number; news: number };

export type Reader = { id: string; name: string; email: string; createdAt: any; bookCount: number };
export type Readers = {
  list: Reader[];
  /** Par fiche du catalogue : combien de lectrices l'ont, et le dernier ajout. */
  books: Map<string, { count: number; lastAdded: number }>;
};

type BureauData = {
  role: AdminRole;
  counts: Counts | null;
  refreshCounts: () => void;
  masterBooks: any[] | null;
  loadMasterBooks: (force?: boolean) => void;
  upsertMasterBook: (book: any) => void;
  /** Réservé à la propriétaire : `null` tant que non chargé. */
  readers: Readers | null;
  loadReaders: () => void;
};

const Context = createContext<BureauData | null>(null);

export function useBureau() {
  const value = useContext(Context);
  if (!value) throw new Error("useBureau doit être utilisé dans le Bureau");
  return value;
}

export function BureauDataProvider({ role, children }: { role: AdminRole; children: React.ReactNode }) {
  const db = useFirestore();
  const pathname = usePathname();
  const [counts, setCounts] = useState<Counts | null>(null);
  const [masterBooks, setMasterBooks] = useState<any[] | null>(null);
  const [readers, setReaders] = useState<Readers | null>(null);
  const loadingBooks = useRef(false);
  const loadingReaders = useRef(false);

  const refreshCounts = useCallback(() => {
    if (!db) return;
    // On ne lit jamais une collection que ce rôle n'a pas le droit de voir.
    if (role === "catalogue") {
      setCounts({ messages: 0, missing: 0, quotes: 0, publishers: 0, news: 0 });
      return;
    }
    const count = (name: string, keep: (data: any) => boolean) =>
      getDocs(collection(db, name))
        .then((snap) => snap.docs.filter((d) => keep(d.data())).length)
        .catch(() => 0);
    const pending = (d: any) => (d.status || "pending") === "pending";
    Promise.all([
      count("adminMessages", (d) => (d.status || "unread") === "unread"),
      count("missingBookReports", pending),
      count("quoteSubmissions", pending),
      count("publisherSubmissions", pending),
      count("actualitesPending", () => true),
    ]).then(([messages, missing, quotes, publishers, news]) => setCounts({ messages, missing, quotes, publishers, news }));
  }, [db, role]);

  useEffect(() => {
    refreshCounts();
  }, [refreshCounts, pathname]);

  const loadMasterBooks = useCallback(
    (force = false) => {
      if (!db || loadingBooks.current || (masterBooks && !force)) return;
      loadingBooks.current = true;
      getDocs(collection(db, "masterBooks"))
        .then((snap) => setMasterBooks(snap.docs.map((d) => ({ ...d.data(), id: d.id }))))
        .catch((err) => {
          console.error("Load Catalogue Error:", err);
          setMasterBooks([]);
        })
        .finally(() => {
          loadingBooks.current = false;
        });
    },
    [db, masterBooks]
  );

  const upsertMasterBook = useCallback((book: any) => {
    setMasterBooks((prev) => {
      if (!prev) return prev;
      return prev.some((b) => b.id === book.id)
        ? prev.map((b) => (b.id === book.id ? { ...b, ...book } : b))
        : [book, ...prev];
    });
  }, []);

  const loadReaders = useCallback(() => {
    if (!db || role !== "owner" || readers || loadingReaders.current) return;
    loadingReaders.current = true;
    (async () => {
      const users = await getDocs(collection(db, "users"));
      const owners = new Map<string, { readers: Set<string>; lastAdded: number }>();
      const list = await Promise.all(
        users.docs.map(async (u) => {
          const data = u.data();
          let bookCount = 0;
          try {
            const books = await getDocs(collection(db, "users", u.id, "books"));
            bookCount = books.size;
            books.docs.forEach((b) => {
              const { masterBookId, dateAdded } = b.data();
              if (!masterBookId) return;
              const entry = owners.get(masterBookId) || { readers: new Set<string>(), lastAdded: 0 };
              entry.readers.add(u.id);
              entry.lastAdded = Math.max(entry.lastAdded, dateAdded?.toMillis?.() || 0);
              owners.set(masterBookId, entry);
            });
          } catch {
            // bibliothèque illisible : comptée à zéro
          }
          return { id: u.id, name: data.name || data.displayName || "—", email: data.email || "—", createdAt: data.createdAt, bookCount };
        })
      );
      const books = new Map([...owners].map(([id, e]) => [id, { count: e.readers.size, lastAdded: e.lastAdded }]));
      setReaders({ list, books });
    })()
      .catch((err) => console.error("Load Readers Error:", err))
      .finally(() => {
        loadingReaders.current = false;
      });
  }, [db, role, readers]);

  return (
    <Context.Provider
      value={{ role, counts, refreshCounts, masterBooks, loadMasterBooks, upsertMasterBook, readers, loadReaders }}
    >
      {children}
    </Context.Provider>
  );
}
