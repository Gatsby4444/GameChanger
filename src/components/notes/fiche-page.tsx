"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Fiche } from "@/lib/data/notes";
import { addCommentAction, deleteCommentAction, listCommentsAction } from "@/app/actions/comments";
import {
  buildCommentThreads,
  commentAuthorLabel,
  replyMention,
  type CommentData,
} from "@/lib/rules/comments";
import { formatRelative } from "@/lib/rules/time";
import { settle } from "@/lib/settle";
import { markHelpfulAction } from "@/app/actions/flows";
import { COMMENTS } from "@/config/app";
import { FullScreen, ScreenBar, iconButtonClass } from "@/components/overlay";
import { useAutoGrow } from "@/components/use-auto-grow";
import { Avatar, Button, Notice, Spinner, cx, inputClass } from "@/components/ui";
import { IconArrowUp, IconCheck, IconChevronLeft, IconClose } from "@/components/icons";
import { FicheBody, FicheHeader } from "./fiche-parts";
import { Reactions } from "@/components/reactions/reactions";

// Page d'une fiche (maquette validée par Jay) : la fiche en haut, telle qu'au
// salon, et ses commentaires dessous, comme sous un post Instagram. Réponses sur
// un seul niveau ; l'auteur de la fiche porte la mention « Auteur » (et reste
// « Anonyme » sur une fiche anonyme : la base ne renvoie pas son prénom).

export const FICHE_PAGE = "fiche";

/** Réponses montrées d'office sous un commentaire ; au-delà, « Voir les N autres ». */
const REPLIES_SHOWN = 2;

export function FichePage({
  fiche,
  sessionTitle,
  channelName,
  now,
  onOpenPage,
  onClose,
}: {
  fiche: Fiche;
  sessionTitle: string;
  channelName: string;
  now: string;
  onOpenPage: (page: number) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [comments, setComments] = useState<CommentData[] | null>(null);
  /** Instant des « il y a 2 min » : relu à chaque chargement des commentaires. */
  const [loadedAt, setLoadedAt] = useState(now);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<CommentData | null>(null);
  const [sending, setSending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useAutoGrow(inputRef, draft, COMMENTS.inputMaxLines);

  const show = (list: CommentData[]) => {
    setComments(list);
    setLoadedAt(new Date().toISOString());
  };

  useEffect(() => {
    let stale = false;
    void settle(listCommentsAction(fiche.id)).then((result) => {
      if (stale) return;
      if (result.ok) show(result.data);
      else setError(result.message);
    });
    return () => {
      stale = true;
    };
  }, [fiche.id]);

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    const topLevel = replyTo === null;
    const result = await settle(
      addCommentAction({ noteId: fiche.id, body, replyTo: replyTo?.id ?? null }),
    );
    setSending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    show(result.data);
    setDraft("");
    if (replyTo) setExpanded((previous) => new Set(previous).add(replyTo.parentId ?? replyTo.id));
    setReplyTo(null);
    // Le nombre de commentaires du salon, derrière, se met à jour.
    router.refresh();
    if (topLevel) {
      requestAnimationFrame(() => {
        const container = scrollRef.current;
        if (container) container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
      });
    }
  };

  const remove = async (comment: CommentData) => {
    setDeleting(comment.id);
    setError(null);
    const result = await settle(deleteCommentAction(fiche.id, comment.id));
    setDeleting(null);
    setConfirmDelete(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    show(result.data);
    if (replyTo && (replyTo.id === comment.id || replyTo.parentId === comment.id)) setReplyTo(null);
    router.refresh();
  };

  const startReply = (comment: CommentData) => {
    setReplyTo(comment);
    inputRef.current?.focus();
  };

  const threads = comments ? buildCommentThreads(comments) : [];
  const itemProps = {
    now: loadedAt,
    confirmDelete,
    deleting,
    onReply: startReply,
    onAskDelete: setConfirmDelete,
    onDelete: (comment: CommentData) => void remove(comment),
  };

  return (
    <FullScreen label="Fiche et commentaires" onClose={onClose}>
      <ScreenBar>
        <button type="button" aria-label="Retour" onClick={onClose} className={iconButtonClass}>
          <IconChevronLeft size={22} />
        </button>
        <div className="min-w-0 flex-1 px-1">
          <p className="truncate font-semibold">Fiche</p>
          <p className="text-muted truncate text-[13px]">
            {sessionTitle} · {channelName}
          </p>
        </div>
      </ScreenBar>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto pt-2 pb-4">
        <FicheHeader fiche={fiche} now={now} />
        <FicheBody fiche={fiche} sessionTitle={sessionTitle} onOpenPage={onOpenPage} />
        <div className="mx-4 mt-1 lg:mx-0">
          <Reactions kind="note" id={fiche.id} initial={fiche.reactions} />
        </div>

        <section
          aria-label="Commentaires"
          className="border-surface-2 mx-4 mt-4 border-t pt-3 lg:mx-0"
        >
          <h2 className="text-[15px] font-semibold">
            Commentaires{comments && comments.length > 0 ? ` · ${comments.length}` : ""}
          </h2>
          {comments === null && !error ? (
            <Spinner className="text-subtle mt-4" />
          ) : comments !== null && comments.length === 0 ? (
            <p className="text-muted mt-2 text-sm">
              Pas encore de commentaire. Une précision, une erreur repérée, une question ? Écris-la
              ici.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-4">
              {threads.map(({ comment, replies }) => {
                const open = expanded.has(comment.id);
                const shown = open ? replies : replies.slice(0, REPLIES_SHOWN);
                const hidden = replies.length - shown.length;
                return (
                  <li key={comment.id} className="flex flex-col gap-3">
                    <CommentItem comment={comment} {...itemProps} />
                    {shown.length > 0 || hidden > 0 ? (
                      <ul className="flex flex-col gap-3 pl-11">
                        {shown.map((reply) => (
                          <li key={reply.id}>
                            <CommentItem comment={reply} small {...itemProps} />
                          </li>
                        ))}
                        {hidden > 0 ? (
                          <li>
                            <button
                              type="button"
                              onClick={() =>
                                setExpanded((previous) => new Set(previous).add(comment.id))
                              }
                              className="text-muted min-h-11 text-[13px] font-semibold"
                            >
                              Voir{" "}
                              {hidden === 1 ? "l'autre réponse" : `les ${hidden} autres réponses`}
                            </button>
                          </li>
                        ) : null}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <div className="border-line shrink-0 border-t px-3 pt-2 pb-[calc(0.5rem+var(--sheet-bottom))]">
        {error ? (
          <div className="pb-2">
            <Notice>{error}</Notice>
          </div>
        ) : null}
        {replyTo ? (
          <p className="text-muted flex items-center gap-1 pb-1 pl-2 text-[13px]">
            Réponse à {commentAuthorLabel(replyTo)}
            <button
              type="button"
              aria-label="Annuler la réponse"
              onClick={() => setReplyTo(null)}
              className="text-muted flex size-8 items-center justify-center rounded-full"
            >
              <IconClose size={16} />
            </button>
          </p>
        ) : null}
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <label htmlFor={`comment-${fiche.id}`} className="sr-only">
            Ton commentaire
          </label>
          <textarea
            ref={inputRef}
            id={`comment-${fiche.id}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={1}
            maxLength={COMMENTS.maxChars}
            placeholder={replyTo ? "Ta réponse…" : "Ajouter un commentaire…"}
            className={cx(inputClass, "min-h-12 resize-none rounded-3xl py-3 leading-6")}
          />
          <Button
            type="submit"
            aria-label="Publier"
            className="size-12 shrink-0 rounded-full px-0"
            disabled={!draft.trim()}
            pending={sending}
          >
            <IconArrowUp size={20} />
          </Button>
        </form>
      </div>
    </FullScreen>
  );
}

/**
 * « Ça m'a aidé » : visible seulement par moi ; l'auteur gagne de l'XP (plafonnée
 * par la base) et l'apprend dans son Activité. Une fois dit, on ne le retire pas.
 */
function HelpfulButton({ comment }: { comment: CommentData }) {
  const [helped, setHelped] = useState(comment.helpedMe);
  const [pending, setPending] = useState(false);
  const [popped, setPopped] = useState(false);
  if (helped) {
    return (
      <span
        className={cx(
          "text-focus-ink inline-flex min-h-9 items-center gap-1 text-[13px] font-semibold",
          popped && "flows-pop",
        )}
      >
        <IconCheck size={15} />
        Ça t&apos;a aidé
      </span>
    );
  }
  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        const result = await settle(markHelpfulAction(comment.id));
        setPending(false);
        if (result.ok) {
          setHelped(true);
          setPopped(true);
        }
      }}
      className="text-muted inline-flex min-h-9 items-center gap-1 text-[13px] font-semibold"
    >
      {pending ? <Spinner /> : null}
      Ça m&apos;a aidé
    </button>
  );
}

function CommentItem({
  comment,
  small = false,
  now,
  confirmDelete,
  deleting,
  onReply,
  onAskDelete,
  onDelete,
}: {
  comment: CommentData;
  small?: boolean;
  now: string;
  confirmDelete: string | null;
  deleting: string | null;
  onReply: (comment: CommentData) => void;
  onAskDelete: (id: string | null) => void;
  onDelete: (comment: CommentData) => void;
}) {
  const mention = replyMention(comment);
  const confirming = confirmDelete === comment.id;
  return (
    <div className="flex gap-2.5">
      <Avatar
        name={comment.authorAnonymous ? "?" : (comment.authorName ?? "?")}
        src={comment.authorAvatarUrl}
        size={small ? 26 : 32}
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-1.5 text-[13px]">
          <span className="font-semibold">{commentAuthorLabel(comment)}</span>
          {comment.isNoteAuthor ? (
            <span className="bg-accent-soft text-accent rounded-md px-1.5 py-0.5 text-[11px] font-semibold">
              Auteur
            </span>
          ) : null}
          <span className="text-subtle">
            · {formatRelative(new Date(comment.createdAt), new Date(now))}
          </span>
        </p>
        <p className="mt-0.5 text-[15px] leading-snug break-words whitespace-pre-wrap">
          {mention ? <span className="text-accent">{mention} </span> : null}
          {comment.body}
        </p>
        <div className="mt-1">
          <Reactions kind="comment" id={comment.id} initial={comment.reactions} size="sm" />
        </div>
        <div className="flex flex-wrap items-center gap-x-3">
          <button
            type="button"
            onClick={() => onReply(comment)}
            className="text-muted min-h-9 text-[13px] font-semibold"
          >
            Répondre
          </button>
          {comment.isMine ? null : <HelpfulButton comment={comment} />}
          {comment.canDelete ? (
            confirming ? (
              <>
                <button
                  type="button"
                  onClick={() => onDelete(comment)}
                  disabled={deleting === comment.id}
                  className="text-danger-ink inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold"
                >
                  {deleting === comment.id ? <Spinner /> : null}
                  Supprimer{comment.parentId === null ? " (et ses réponses)" : ""}
                </button>
                <button
                  type="button"
                  onClick={() => onAskDelete(null)}
                  className="text-muted min-h-9 text-[13px]"
                >
                  Annuler
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onAskDelete(comment.id)}
                className="text-subtle min-h-9 text-[13px]"
              >
                Supprimer
              </button>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
