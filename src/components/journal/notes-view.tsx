"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { collection, doc, addDoc, deleteDoc, orderBy, query, serverTimestamp } from "firebase/firestore";
import { useAmbientDark } from "@/hooks/use-ambient-dark";
import { useUser, useFirestore, useCollection } from "@/firebase";
import { errorEmitter } from "@/firebase/error-emitter";
import { FirestorePermissionError } from "@/firebase/errors";
import { NotesBoard, type NewNote } from "@/components/journal/notes-board";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export function NotesView({ embedded = false }: { embedded?: boolean }) {
  const { user } = useUser();
  const db = useFirestore();
  const { toast } = useToast();
  const isAmbientDark = useAmbientDark();

  // Toutes les notes (sans limit)
  const entriesQuery = useMemo(() => {
    if (!db || !user) return null;
    return query(collection(db, "users", user.uid, "journal"), orderBy("date", "desc"));
  }, [db, user]);
  const { data: entries = [], loading: entriesLoading } = useCollection(entriesQuery);

  // Les livres servent à la liste déroulante et au classement en dossiers
  const booksQuery = useMemo(() => {
    if (!db || !user) return null;
    return collection(db, "users", user.uid, "books");
  }, [db, user]);
  const { data: books = [], loading: booksLoading } = useCollection(booksQuery);

  const handleSave = async (note: NewNote) => {
    if (!db || !user) return false;
    const data: any = { type: "lecture", title: note.title, content: note.content, date: serverTimestamp() };
    if (note.bookId) data.bookId = note.bookId;
    if (note.tag) data.tag = note.tag;
    if (note.humeur) data.humeur = note.humeur;

    const journalRef = collection(db, "users", user.uid, "journal");
    try {
      // Sans attendre la réponse du serveur : la note s'affiche tout de suite, même hors réseau.
      addDoc(journalRef, data).catch(() => {
        errorEmitter.emit("permission-error", new FirestorePermissionError({ path: journalRef.path, operation: "create", requestResourceData: data }));
      });
      toast({ title: "Note enregistrée" });
      return true;
    } catch {
      toast({ variant: "destructive", title: "Enregistrement impossible" });
      return false;
    }
  };

  const handleDelete = async (noteId: string) => {
    if (!db || !user || !noteId) return;
    try {
      await deleteDoc(doc(db, "users", user.uid, "journal", noteId));
      toast({ title: "Note supprimée" });
    } catch {
      toast({ variant: "destructive", title: "Erreur de suppression" });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      {!embedded && (
        <div className="flex flex-col gap-3 pt-2">
          <Link href="/journal" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" /> Journal
          </Link>
          <h1 className={cn("text-3xl sm:text-4xl font-headline italic", isAmbientDark && "text-[#F5F1E8]")}>Mes notes de lecture</h1>
        </div>
      )}
      <NotesBoard
        entries={entries}
        books={books}
        loading={entriesLoading || booksLoading}
        dark={isAmbientDark}
        onSave={handleSave}
        onDelete={handleDelete}
      />
    </div>
  );
}
