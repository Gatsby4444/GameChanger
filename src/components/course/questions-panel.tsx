"use client";

import { useEffect, useRef, useState } from "react";
import type { ThreadMessage, ThreadSummary } from "@/lib/data/threads";
import {
  forkThreadAction,
  openThreadAction,
  searchThreadsAction,
  setThreadHiddenAction,
  setThreadVisibilityAction,
  toggleThreadUsefulAction,
} from "@/app/actions/threads";
import { askQuestion } from "@/lib/ai/chat-request";
import { threadAuthorLabel, threadDisplayTitle } from "@/lib/rules/threads";
import { AI, CHAT } from "@/config/app";
import { Markdown } from "@/components/markdown-client";
import { Badge, Button, Notice, Spinner, cx, inputClass } from "@/components/ui";
import { IconChevronLeft, IconSearch, IconSend } from "@/components/icons";

/** Liste des modules, ou un module ouvert (id null : nouvelle question en cours d'envoi). */
type View = { kind: "list" } | { kind: "thread"; id: string | null };

type Message = ThreadMessage & { pending?: boolean };

const SEARCH_DELAY_MS = 400;

/**
 * Questions à l'IA sur la séance, rangées en « modules » : un fil par question,
 * titré par l'IA, visible par la classe sauf si l'auteur le rend privé. Les droits
 * (auteur, admin, anonymat) et le quota sont tenus par le serveur ; cet écran
 * annonce seulement ce que l'élève peut faire.
 */
export function QuestionsPanel({
  sessionId,
  initialThreads,
  initialQuestionsLeft,
  available,
  isAdmin,
}: {
  sessionId: string;
  initialThreads: ThreadSummary[];
  initialQuestionsLeft: number;
  /** Faux tant qu'aucune fiche de la séance n'est lisible : on ne peut pas poser de question. */
  available: boolean;
  isAdmin: boolean;
}) {
  const [threads, setThreads] = useState(initialThreads);
  const [questionsLeft, setQuestionsLeft] = useState(initialQuestionsLeft);
  const [view, setView] = useState<View>({ kind: "list" });
  const [current, setCurrent] = useState<ThreadSummary | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [draft, setDraft] = useState("");
  const [newShared, setNewShared] = useState(true);
  const [newAnonymous, setNewAnonymous] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ThreadSummary[]>([]);
  const [similar, setSimilar] = useState<ThreadSummary[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (view.kind === "thread") endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, view.kind]);

  // Recherche dans les modules de la séance (le serveur cherche par mots, sans accents).
  const searching = query.trim().length >= 2;
  useEffect(() => {
    if (!searching) return;
    let stale = false;
    const timer = setTimeout(() => {
      void searchThreadsAction(sessionId, query).then((result) => {
        if (!stale && result.ok) setSearchResults(result.data);
      });
    }, SEARCH_DELAY_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query, searching, sessionId]);

  // « Questions proches » pendant qu'on écrit une nouvelle question.
  const writingNew = view.kind === "list" && draft.trim().length >= CHAT.similarMinChars;
  useEffect(() => {
    if (!writingNew) return;
    let stale = false;
    const timer = setTimeout(() => {
      void searchThreadsAction(sessionId, draft).then((result) => {
        if (!stale && result.ok) setSimilar(result.data.slice(0, 3));
      });
    }, SEARCH_DELAY_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [draft, writingNew, sessionId]);

  const refreshList = async () => {
    const result = await searchThreadsAction(sessionId, "");
    if (result.ok) setThreads(result.data);
  };

  const openThread = async (id: string) => {
    setError(null);
    setView({ kind: "thread", id });
    setCurrent(threads.find((thread) => thread.id === id) ?? null);
    setMessages([]);
    setLoadingThread(true);
    const result = await openThreadAction(sessionId, id);
    setLoadingThread(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setCurrent(result.data.thread);
    setMessages(result.data.messages);
  };

  const backToList = () => {
    setView({ kind: "list" });
    setCurrent(null);
    setMessages([]);
    setError(null);
    void refreshList();
  };

  const ask = async () => {
    const text = draft.trim();
    if (!text || streaming || questionsLeft === 0) return;
    const threadId = view.kind === "thread" ? view.id : null;
    setError(null);
    setDraft("");
    setSimilar([]);
    setStreaming(true);
    const answerId = `answer-${Date.now()}`;
    const questionId = `question-${Date.now()}`;
    if (threadId === null) {
      setView({ kind: "thread", id: null });
      setCurrent(null);
    }
    setMessages((previous) => [
      ...(threadId === null ? [] : previous),
      { id: questionId, role: "user", content: text, pending: true },
      { id: answerId, role: "assistant", content: "", pending: true },
    ]);
    const result = await askQuestion(
      { sessionId, threadId, question: text, shared: newShared, anonymous: newAnonymous },
      {
        onThread: (id) => setView({ kind: "thread", id }),
        onText: (answer) =>
          setMessages((previous) =>
            previous.map((message) =>
              message.id === answerId ? { ...message, content: answer } : message,
            ),
          ),
      },
    );
    setStreaming(false);
    if (!result.ok) {
      setMessages((previous) =>
        previous.filter((message) => message.id !== answerId && message.id !== questionId),
      );
      setError(result.message);
      setDraft(text);
      if (threadId === null) setView({ kind: "list" });
      return;
    }
    setQuestionsLeft((left) => Math.max(0, left - 1));
    // Relit le module (titre, compteurs) et la liste, sans effacer la réponse affichée.
    const reloaded = await openThreadAction(sessionId, result.threadId);
    if (reloaded.ok) {
      setCurrent(reloaded.data.thread);
      setMessages(reloaded.data.messages);
    }
    void refreshList();
  };

  /** Applique une action serveur, puis relit le module ouvert. */
  const run = async (action: () => Promise<{ ok: boolean; message?: string }>) => {
    if (busy || !current) return;
    setBusy(true);
    setError(null);
    const result = await action();
    setBusy(false);
    if (!result.ok) {
      setError(result.message ?? null);
      return;
    }
    const reloaded = await openThreadAction(sessionId, current.id);
    if (reloaded.ok) setCurrent(reloaded.data.thread);
    void refreshList();
  };

  const fork = async () => {
    if (busy || !current) return;
    setBusy(true);
    setError(null);
    const result = await forkThreadAction(current.id);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    await openThread(result.data.threadId);
    void refreshList();
  };

  const listed = searching ? searchResults : threads;
  const canAskHere = view.kind === "list" || current === null || current.isMine;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Questions de la classe</h2>
        <span className="text-muted text-[13px]">
          {questionsLeft} question{questionsLeft > 1 ? "s" : ""} restante
          {questionsLeft > 1 ? "s" : ""} aujourd&apos;hui
        </span>
      </div>

      {view.kind === "list" ? (
        <>
          <label className="relative block">
            <span className="sr-only">Chercher dans les questions</span>
            <IconSearch
              size={18}
              className="text-subtle pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Chercher une question"
              className={cx(inputClass, "pl-10")}
            />
          </label>
          <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
            {listed.length === 0 ? (
              <li className="text-muted text-sm">
                {searching
                  ? "Aucune question ne correspond."
                  : "Pas encore de question sur cette séance. Pose la première : l'IA répond uniquement à partir des notes de ta classe et cite ses sources."}
              </li>
            ) : (
              listed.map((thread) => (
                <li key={thread.id}>
                  <ThreadRow thread={thread} onOpen={() => void openThread(thread.id)} />
                </li>
              ))
            )}
          </ul>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={backToList}
              className="text-muted -ml-1 inline-flex min-h-11 items-center gap-1 self-start text-sm"
            >
              <IconChevronLeft size={18} />
              Toutes les questions
            </button>
            {current ? (
              <ThreadHeader
                thread={current}
                isAdmin={isAdmin}
                busy={busy}
                onVisibility={(shared, anonymous) =>
                  void run(() => setThreadVisibilityAction(current.id, shared, anonymous))
                }
                onUseful={() => void run(() => toggleThreadUsefulAction(current.id))}
                onHidden={(hidden) => void run(() => setThreadHiddenAction(current.id, hidden))}
                onFork={() => void fork()}
              />
            ) : (
              <p className="text-muted text-sm">Nouvelle question</p>
            )}
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
            {loadingThread ? <Spinner className="text-subtle" /> : null}
            {messages.map((message) => (
              <div
                key={message.id}
                className={cx(
                  "max-w-[92%] rounded-lg px-3.5 py-2.5",
                  message.role === "user" ? "bg-ink self-end text-white" : "bg-surface self-start",
                )}
              >
                {message.role === "user" ? (
                  <p className="text-[15px] break-words whitespace-pre-wrap">{message.content}</p>
                ) : message.content ? (
                  <Markdown>{message.content}</Markdown>
                ) : (
                  <Spinner className="text-subtle" />
                )}
              </div>
            ))}
            <div ref={endRef} />
          </div>
        </>
      )}

      {error ? <Notice>{error}</Notice> : null}

      {!available ? (
        <p className="text-muted text-sm">
          Les questions s&apos;ouvrent dès qu&apos;une fiche de la séance est lisible.
        </p>
      ) : !canAskHere ? (
        <p className="text-muted text-sm">
          Pour poser ta propre suite, utilise « Continuer de mon côté ».
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {writingNew && similar.length > 0 ? (
            <div className="flex flex-col gap-1">
              <p className="text-muted text-[13px]">Déjà demandé dans ta classe :</p>
              {similar.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => void openThread(thread.id)}
                  className="border-line hover:bg-surface min-h-11 rounded-md border px-3 py-2 text-left text-sm break-words"
                >
                  {threadDisplayTitle(thread.title, thread.firstQuestion)}
                </button>
              ))}
            </div>
          ) : null}
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void ask();
            }}
          >
            <label htmlFor="chat-question" className="sr-only">
              Ta question
            </label>
            <textarea
              id="chat-question"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void ask();
                }
              }}
              rows={1}
              maxLength={AI.maxQuestionChars}
              placeholder={
                view.kind === "list"
                  ? "Ex. : c'est quoi le critère de Riemann ?"
                  : "Une autre question sur ce sujet"
              }
              className={cx(inputClass, "max-h-40 min-h-12 resize-none py-3")}
              disabled={questionsLeft === 0}
            />
            <Button
              type="submit"
              aria-label="Envoyer"
              className="min-h-12 min-w-12"
              disabled={streaming || !draft.trim() || questionsLeft === 0}
            >
              {streaming ? <Spinner /> : <IconSend size={18} />}
            </Button>
          </form>
          {view.kind === "list" ? (
            <div className="flex flex-wrap gap-x-4">
              <Toggle checked={newShared} onChange={setNewShared}>
                Visible par la classe
              </Toggle>
              <Toggle checked={newAnonymous} onChange={setNewAnonymous} disabled={!newShared}>
                Anonyme
              </Toggle>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

function ThreadRow({ thread, onOpen }: { thread: ThreadSummary; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="border-line hover:bg-surface flex min-h-12 w-full flex-col gap-1 rounded-md border px-3 py-2.5 text-left"
    >
      <span className="font-medium break-words">
        {threadDisplayTitle(thread.title, thread.firstQuestion)}
      </span>
      <span className="text-muted flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
        <span>{threadAuthorLabel(thread)}</span>
        <span aria-hidden="true">·</span>
        <span>
          {thread.questionCount} question{thread.questionCount > 1 ? "s" : ""}
        </span>
        {thread.usefulCount > 0 ? (
          <>
            <span aria-hidden="true">·</span>
            <span>Utile ({thread.usefulCount})</span>
          </>
        ) : null}
        <ThreadBadges thread={thread} />
      </span>
    </button>
  );
}

function ThreadBadges({ thread }: { thread: ThreadSummary }) {
  return (
    <>
      {!thread.shared ? <Badge>Privé</Badge> : null}
      {thread.hidden ? <Badge tone="warn">Masqué pour la classe</Badge> : null}
    </>
  );
}

function ThreadHeader({
  thread,
  isAdmin,
  busy,
  onVisibility,
  onUseful,
  onHidden,
  onFork,
}: {
  thread: ThreadSummary;
  isAdmin: boolean;
  busy: boolean;
  onVisibility: (shared: boolean, anonymous: boolean) => void;
  onUseful: () => void;
  onHidden: (hidden: boolean) => void;
  onFork: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="leading-snug font-semibold break-words">
        {threadDisplayTitle(thread.title, thread.firstQuestion)}
      </h3>
      <p className="text-muted flex flex-wrap items-center gap-2 text-[13px]">
        <span>{threadAuthorLabel(thread)}</span>
        <ThreadBadges thread={thread} />
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {thread.isMine ? (
          <>
            <Toggle
              checked={thread.shared}
              disabled={busy}
              onChange={(shared) => onVisibility(shared, thread.anonymous)}
            >
              Visible par la classe
            </Toggle>
            <Toggle
              checked={thread.anonymous}
              disabled={busy || !thread.shared}
              onChange={(anonymous) => onVisibility(thread.shared, anonymous)}
            >
              Anonyme
            </Toggle>
          </>
        ) : (
          <>
            <Button
              size="sm"
              variant={thread.usefulByMe ? "primary" : "secondary"}
              aria-pressed={thread.usefulByMe}
              disabled={busy}
              onClick={onUseful}
            >
              Utile{thread.usefulCount > 0 ? ` (${thread.usefulCount})` : ""}
            </Button>
            <Button size="sm" variant="secondary" disabled={busy} onClick={onFork}>
              Continuer de mon côté
            </Button>
          </>
        )}
        {isAdmin && thread.shared ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => onHidden(!thread.hidden)}
          >
            {thread.hidden ? "Réafficher pour la classe" : "Masquer pour la classe"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  disabled = false,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  children: string;
}) {
  return (
    <label
      className={cx(
        "flex min-h-11 cursor-pointer items-center gap-2 text-sm",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <input
        type="checkbox"
        className="size-5 accent-[var(--color-ink)]"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      {children}
    </label>
  );
}
