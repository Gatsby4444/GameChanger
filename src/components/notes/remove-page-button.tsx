"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { removeNotePageAction } from "@/app/actions/admin";
import { IconTrash } from "@/components/icons";

/** Retirer une page ratée d'une fiche (auteur ou admin) ; la fiche est relue ensuite. */
export function RemovePageButton({ noteId, page }: { noteId: string; page: number }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col items-start gap-1">
      {confirming ? (
        <div className="flex gap-1">
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await removeNotePageAction(noteId, page);
                if (!result.ok) setError(result.message);
                else {
                  setConfirming(false);
                  router.refresh();
                }
              })
            }
            className="min-h-11 rounded-md px-2 text-sm font-medium text-red-700 hover:bg-red-50"
          >
            Retirer la page {page}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="text-muted min-h-11 rounded-md px-2 text-sm"
          >
            Annuler
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="text-muted hover:bg-surface inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm"
        >
          <IconTrash size={16} />
          Page {page}
        </button>
      )}
      {error ? <p className="text-xs text-red-700">{error}</p> : null}
    </div>
  );
}
