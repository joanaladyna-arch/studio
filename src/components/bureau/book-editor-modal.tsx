"use client";

import { MasterBookEditor } from "@/components/master-book-editor";
import { Modal } from "@/components/bureau/ui";

/** La fiche d'un livre du catalogue, dans une fenêtre. */
export function BookEditorModal({
  book,
  onClose,
  onSaved,
}: {
  book: any | null;
  onClose: () => void;
  onSaved?: (saved: any) => void;
}) {
  return (
    <Modal open={!!book} onClose={onClose} title={book?.isNew ? "Nouvelle fiche" : "Modifier la fiche"} className="max-w-3xl" hideTitle>
      {book && <MasterBookEditor book={book} onClose={onClose} onSaved={onSaved} />}
    </Modal>
  );
}
