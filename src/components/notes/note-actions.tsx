"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteNoteAction, retryTranscriptionAction } from "@/app/actions/notes";
import { Button, Notice } from "@/components/ui";
import { IconRefresh, IconTrash } from "@/components/icons";

export function NoteActions({
  noteId,
  canDelete,
  canRetry,
  backHref,
}: {
  noteId: string;
  canDelete: boolean;
  canRetry: boolean;
  backHref: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "info"; text: string } | null>(null);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {canRetry ? (
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await retryTranscriptionAction(noteId);
                setMessage(
                  result.ok
                    ? { tone: "info", text: "Nouvelle lecture lancée. Reviens dans une minute." }
                    : { tone: "error", text: result.message },
                );
              })
            }
          >
            <IconRefresh size={16} />
            Relancer la lecture
          </Button>
        ) : null}
        {canDelete ? (
          confirming ? (
            <>
              <Button
                variant="danger"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const result = await deleteNoteAction(noteId);
                    if (result.ok) router.push(backHref);
                    else setMessage({ tone: "error", text: result.message });
                  })
                }
              >
                Oui, supprimer
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Annuler
              </Button>
            </>
          ) : (
            <Button variant="danger" onClick={() => setConfirming(true)}>
              <IconTrash size={16} />
              Supprimer la fiche
            </Button>
          )
        ) : null}
      </div>
      {confirming ? (
        <p className="text-muted text-sm">Les points gagnés avec cette fiche seront retirés.</p>
      ) : null}
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
    </div>
  );
}
