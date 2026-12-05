"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteNoteAction, retryTranscriptionAction } from "@/app/actions/notes";
import { Button, Notice } from "@/components/ui";
import { Menu, MenuItem } from "@/components/overlay";
import { IconMore, IconRefresh } from "@/components/icons";

/** « Relancer la lecture » : utile seulement quand l'IA n'a pas su lire la fiche. */
export function NoteRetry({ noteId }: { noteId: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ tone: "error" | "info"; text: string } | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="secondary"
        className="self-start"
        pending={pending}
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
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
    </div>
  );
}

/** Menu « ⋯ » d'une fiche : la suppression (action rare et définitive) y est rangée. */
export function NoteMenu({ noteId, backHref }: { noteId: string; backHref: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <Menu label="Plus d'actions sur la fiche" trigger={<IconMore size={22} />}>
      {() =>
        confirming ? (
          <div className="flex flex-col gap-2 p-2">
            <p className="text-sm">
              Supprimer cette fiche ? Les points gagnés avec seront retirés. C&apos;est définitif.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Annuler
              </Button>
              <Button
                variant="danger"
                pending={pending}
                onClick={() =>
                  startTransition(async () => {
                    const result = await deleteNoteAction(noteId);
                    if (result.ok) router.replace(backHref);
                    else setError(result.message);
                  })
                }
              >
                Supprimer
              </Button>
            </div>
            {error ? <Notice>{error}</Notice> : null}
          </div>
        ) : (
          <MenuItem tone="danger" onSelect={() => setConfirming(true)}>
            Supprimer la fiche
          </MenuItem>
        )
      }
    </Menu>
  );
}
