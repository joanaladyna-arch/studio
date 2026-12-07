"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { collection, doc, addDoc, deleteDoc, orderBy, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { useAmbientDark } from "@/hooks/use-ambient-dark";
import { useUser, useFirestore, useCollection } from "@/firebase";
import { NuageBoard, CLOUD_COLORS } from "@/components/journal/nuage-board";
import { exactKey, looseKey, findDuplicates, type CloudWord } from "@/lib/nuage";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type Lookup = { definition: { nature: string; text: string } | null; suggestion: string | null };

/** `undefined` : le Wiktionnaire n'a pas répondu, on réessaiera. */
async function fetchDefinition(word: string): Promise<Lookup | undefined> {
  try {
    const res = await fetch(`/api/definition?mot=${encodeURIComponent(word)}`);
    if (!res.ok) return undefined;
    const data = await res.json();
    return { definition: data.definition ?? null, suggestion: data.suggestion ?? null };
  } catch {
    return undefined;
  }
}

const tidy = (typed: string) => typed.replace(/\s+/g, " ").trim().toLowerCase();

/** Champs à enregistrer d'après la réponse du Wiktionnaire. */
const fields = (found: Lookup) => ({
  looked: true,
  def: found.definition?.text || "",
  nature: found.definition?.nature || "",
  suggestion: found.suggestion || "",
});

export function NuageView({ embedded = false }: { embedded?: boolean }) {
  const { user } = useUser();
  const db = useFirestore();
  const { toast } = useToast();
  const isAmbientDark = useAmbientDark();

  const wordsQuery = useMemo(() => {
    if (!db || !user) return null;
    return query(collection(db, "users", user.uid, "nuageWords"), orderBy("addedAt", "desc"));
  }, [db, user]);
  const { data = [], loading } = useCollection(wordsQuery);
  const words = data as unknown as CloudWord[];

  const ref = (id: string) => doc(db!, "users", user!.uid, "nuageWords", id);

  // Les mots déjà enregistrés reçoivent leur définition, un par un.
  const asked = useRef(new Set<string>());
  const [lookupRound, setLookupRound] = useState(0);
  const busy = useRef(false);
  useEffect(() => {
    if (!db || !user || loading || busy.current) return;
    const next = words.find((w) => !w.looked && !asked.current.has(w.id));
    if (!next) return;
    busy.current = true;
    asked.current.add(next.id);
    (async () => {
      const found = await fetchDefinition(next.word);
      if (found) {
        await updateDoc(ref(next.id), next.mine ? { looked: true } : fields(found)).catch(() => {});
      }
      busy.current = false;
      setLookupRound((n) => n + 1);
    })();
  }, [db, user, loading, words, lookupRound]); // eslint-disable-line react-hooks/exhaustive-deps

  // Doublons : retirés dès qu'ils sont repérés, avec un message qui les nomme.
  const removed = useRef(new Set<string>());
  useEffect(() => {
    if (!db || !user || loading) return;
    const duplicates = findDuplicates(words).filter((d) => !removed.current.has(d.remove.id));
    if (duplicates.length === 0) return;
    duplicates.forEach(({ remove }) => {
      removed.current.add(remove.id);
      deleteDoc(ref(remove.id)).catch(() => {});
    });
    const names = duplicates.map((d) => d.remove.word).join(", ");
    toast({ title: duplicates.length > 1 ? "Doublons retirés" : "Doublon retiré", description: names });
  }, [db, user, loading, words]); // eslint-disable-line react-hooks/exhaustive-deps

  const markExisting = (w: CloudWord) => {
    updateDoc(ref(w.id), { again: true }).catch(() => {});
    return w.id;
  };

  const handleAdd = async (typed: string) => {
    if (!db || !user) return null;
    const word = tidy(typed);
    const same = words.find((w) => exactKey(w.word) === exactKey(word));
    if (same) return markExisting(same);

    const found = await fetchDefinition(word);
    // Variante sans accent d'un mot déjà là, et sans définition propre : c'est le même mot.
    const variant = words.find((w) => looseKey(w.word) === looseKey(word));
    if (variant && found && !found.definition) return markExisting(variant);

    const data: Record<string, unknown> = {
      word,
      color: CLOUD_COLORS[words.length % CLOUD_COLORS.length],
      addedAt: serverTimestamp(),
    };
    if (found) Object.assign(data, fields(found));
    try {
      const added = await addDoc(collection(db, "users", user.uid, "nuageWords"), data);
      return added.id;
    } catch {
      toast({ variant: "destructive", title: "Erreur d'ajout" });
      return null;
    }
  };

  /** Corrige l'orthographe d'un mot et va chercher sa définition. */
  const handleRename = async (w: CloudWord, typed: string) => {
    if (!db || !user) return null;
    const word = tidy(typed);
    if (!word || word === w.word) return w.id;
    const other = words.find((x) => x.id !== w.id && exactKey(x.word) === exactKey(word));
    try {
      if (other) {
        await deleteDoc(ref(w.id));
        return markExisting(other);
      }
      const found = await fetchDefinition(word);
      // La définition écrite par la lectrice est conservée.
      const next = w.mine
        ? { word, wiki: found?.definition?.text || "", nature: "", suggestion: "" }
        : { word, wiki: "", ...(found ? fields(found) : { looked: false, def: "", nature: "", suggestion: "" }) };
      await updateDoc(ref(w.id), next);
      return w.id;
    } catch {
      toast({ variant: "destructive", title: "Correction impossible" });
      return null;
    }
  };

  /** La lectrice préfère son orthographe : plus de proposition. */
  const handleKeep = (w: CloudWord) => {
    if (!db || !user) return;
    updateDoc(ref(w.id), { suggestion: "" }).catch(() => {});
  };

  const handleRemove = async (w: CloudWord) => {
    if (!db || !user) return;
    try {
      await deleteDoc(ref(w.id));
      toast({ title: `"${w.word}" retiré` });
    } catch {
      toast({ variant: "destructive", title: "Erreur" });
    }
  };

  /** `null` : revenir à la définition du Wiktionnaire. */
  const handleDefine = (w: CloudWord, text: string | null) => {
    if (!db || !user) return;
    const wiki = (w.mine ? w.wiki : w.def) || "";
    const own = (text || "").trim();
    const mine = !!own && own !== wiki;
    updateDoc(ref(w.id), { def: mine ? own : wiki, mine, wiki, looked: true }).catch(() => {
      toast({ variant: "destructive", title: "Enregistrement impossible" });
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      {!embedded && (
        <div className="flex flex-col gap-3 pt-2">
          <Link href="/journal" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" /> Journal
          </Link>
          <h1 className={cn("text-3xl sm:text-4xl font-headline italic", isAmbientDark && "text-[#F5F1E8]")}>Nuage des mots</h1>
        </div>
      )}
      <NuageBoard words={words} dark={isAmbientDark} onAdd={handleAdd} onRemove={handleRemove} onDefine={handleDefine} onRename={handleRename} onKeep={handleKeep} />
    </div>
  );
}
