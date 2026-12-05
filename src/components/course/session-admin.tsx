"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteSessionAction, mergeSessionsAction, updateSessionAction } from "@/app/actions/admin";
import { formatSessionDate } from "@/lib/rules/time";
import { Button, Field, Notice, TextInput, cx, inputClass } from "@/components/ui";
import {
  FullScreen,
  ScreenBar,
  forgetOverlay,
  iconButtonClass,
  useOverlay,
} from "@/components/overlay";
import { IconClose, IconMore } from "@/components/icons";

const OVERLAY = "modifier-seance";

type SessionOption = { id: string; title: string; date: string };

/**
 * Gestion d'une séance : renommer et changer la date (créateur ou admin),
 * fusionner avec une autre séance créée en double, supprimer (admin).
 * Réglage rare : un bouton « ⋯ » dans l'en-tête ouvre un écran plein.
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
  const { open, show, hide } = useOverlay(OVERLAY);
  const [newTitle, setNewTitle] = useState(title);
  const [newDate, setNewDate] = useState(date);
  const [mergeInto, setMergeInto] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<"save" | "merge" | "delete" | null>(null);

  const run = (
    key: "save" | "merge" | "delete",
    action: () => Promise<{ ok: boolean; message?: string }>,
    then: () => void,
  ) => {
    setError(null);
    setBusy(key);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.message ?? null);
      else then();
    });
  };
  const leaveTo = (href: string) => {
    forgetOverlay(OVERLAY);
    router.replace(href);
  };

  return (
    <>
      <button
        type="button"
        aria-label="Modifier la séance"
        onClick={() => show()}
        className={iconButtonClass}
      >
        <IconMore size={22} />
      </button>
      {open ? (
        <FullScreen label="Modifier la séance" onClose={() => hide()}>
          <ScreenBar>
            <button
              type="button"
              aria-label="Fermer"
              onClick={() => hide()}
              className={iconButtonClass}
            >
              <IconClose size={22} />
            </button>
            <p className="min-w-0 flex-1 truncate px-1 font-semibold">Modifier la séance</p>
          </ScreenBar>
          <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
            <form
              className="flex flex-col gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                run(
                  "save",
                  () => updateSessionAction(sessionId, newTitle, newDate),
                  () => {
                    hide();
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
                <Button
                  type="submit"
                  disabled={pending || !newTitle.trim()}
                  pending={pending && busy === "save"}
                >
                  Enregistrer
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
                    pending={pending && busy === "merge"}
                    onClick={() =>
                      run(
                        "merge",
                        () => mergeSessionsAction(sessionId, mergeInto),
                        () => leaveTo(`${sessionHrefBase}${mergeInto}`),
                      )
                    }
                  >
                    Fusionner
                  </Button>
                </div>
                <p className="text-subtle text-[13px]">
                  Les fiches et questions de cette séance rejoignent l&apos;autre, puis le cours IA
                  est refait.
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
                      pending={pending && busy === "delete"}
                      onClick={() =>
                        run(
                          "delete",
                          () => deleteSessionAction(sessionId),
                          () => leaveTo(channelHref),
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
        </FullScreen>
      ) : null}
    </>
  );
}
