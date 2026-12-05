"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteSessionAction, mergeSessionsAction, updateSessionAction } from "@/app/actions/admin";
import { formatSessionDate } from "@/lib/rules/time";
import { Button, Field, Notice, TextInput, cx, inputClass } from "@/components/ui";

type SessionOption = { id: string; title: string; date: string };

/**
 * Gestion d'une séance : renommer et changer la date (créateur ou admin),
 * fusionner avec une autre séance créée en double, supprimer (admin).
 */
export function SessionAdmin({
  sessionId,
  title,
  date,
  channelHref,
  sessionHrefBase,
  otherSessions,
  isAdmin,
}: {
  sessionId: string;
  title: string;
  date: string;
  channelHref: string;
  /** Début de l'adresse d'une séance du salon ; l'identifiant est ajouté au bout. */
  sessionHrefBase: string;
  otherSessions: SessionOption[];
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [newTitle, setNewTitle] = useState(title);
  const [newDate, setNewDate] = useState(date);
  const [mergeInto, setMergeInto] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<{ ok: boolean; message?: string }>, then: () => void) => {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.message ?? null);
      else then();
    });
  };

  if (!open) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Modifier la séance
      </Button>
    );
  }

  return (
    <div className="border-line flex flex-col gap-4 rounded-lg border p-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          run(
            () => updateSessionAction(sessionId, newTitle, newDate),
            () => {
              setOpen(false);
              router.refresh();
            },
          );
        }}
      >
        <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
          <Field label="Date" htmlFor="edit-session-date">
            <TextInput
              id="edit-session-date"
              type="date"
              value={newDate}
              onChange={(event) => setNewDate(event.target.value)}
              required
            />
          </Field>
          <Field label="Titre" htmlFor="edit-session-title">
            <TextInput
              id="edit-session-title"
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              maxLength={120}
              required
            />
          </Field>
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={pending || !newTitle.trim()}>
            Enregistrer
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            Fermer
          </Button>
        </div>
      </form>

      {isAdmin && otherSessions.length > 0 ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="merge-into" className="text-sm font-medium">
            Séance créée en double ? La fusionner avec :
          </label>
          <div className="flex gap-2">
            <select
              id="merge-into"
              value={mergeInto}
              onChange={(event) => setMergeInto(event.target.value)}
              className={cx(inputClass, "min-h-11")}
            >
              <option value="">Choisir une séance…</option>
              {otherSessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {formatSessionDate(session.date)} — {session.title}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              disabled={pending || !mergeInto}
              onClick={() =>
                run(
                  () => mergeSessionsAction(sessionId, mergeInto),
                  () => router.push(`${sessionHrefBase}${mergeInto}`),
                )
              }
            >
              Fusionner
            </Button>
          </div>
          <p className="text-subtle text-[13px]">
            Les fiches et questions de cette séance rejoignent l&apos;autre, puis le cours IA est
            refait.
          </p>
        </div>
      ) : null}

      {isAdmin ? (
        confirmDelete ? (
          <div className="bg-surface flex flex-col gap-2 rounded-md p-3">
            <p className="text-sm">
              Supprimer la séance efface ses fiches, son cours IA et les points gagnés avec.
              C&apos;est définitif.
            </p>
            <div className="flex gap-2">
              <Button
                variant="danger"
                size="sm"
                disabled={pending}
                onClick={() =>
                  run(
                    () => deleteSessionAction(sessionId),
                    () => router.push(channelHref),
                  )
                }
              >
                Supprimer définitivement
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                Annuler
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="danger"
            size="sm"
            className="self-start"
            onClick={() => setConfirmDelete(true)}
          >
            Supprimer la séance
          </Button>
        )
      ) : null}

      {error ? <Notice>{error}</Notice> : null}
    </div>
  );
}
