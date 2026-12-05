"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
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
import { threadDisplayTitle, threadListAuthor, threadSubtitle } from "@/lib/rules/threads";
import { AI, CHAT } from "@/config/app";
import { Markdown } from "@/components/markdown-client";
import {
  FullScreen,
  Menu,
  MenuItem,
  MenuSwitch,
  ScreenBar,
  iconButtonClass,
  useMediaQuery,
  useOverlay,
} from "@/components/overlay";
import { Badge, Button, Notice, Spinner, cx, inputClass } from "@/components/ui";
import {
  IconArrowUp,
  IconChevronLeft,
  IconClose,
  IconMenu,
  IconMore,
  IconPlusSquare,
  IconSearch,
} from "@/components/icons";

// Questions à l'IA sur une séance, rangées en « modules » (un fil par question).
// Sur téléphone : un écran plein, à la manière d'une app de discussion (une ligne
// en haut, les messages, la saisie en bas ; la liste et les réglages dans des
// menus). Sur ordinateur : le même contenu dans le panneau de droite.
// Les droits (auteur, admin, anonymat) et le quota sont tenus par le serveur.

export const QUESTIONS_OVERLAY = "questions";

type Props = {
  sessionId: string;
  sessionTitle: string;
  initialThreads: ThreadSummary[];
  initialQuestionsLeft: number;
  /** Faux tant qu'aucune fiche de la séance n'est lisible. */
  available: boolean;
  isAdmin: boolean;
};

/** Ouvre l'écran des questions (téléphone). */
export function useOpenQuestions() {
  return useOverlay(QUESTIONS_OVERLAY).show;
}

/**
 * Posé une fois dans la page de séance : panneau sur ordinateur, écran plein
 * (ouvert depuis l'onglet « Questions ») sur téléphone.
 */
export function SessionQuestions(props: Props) {
  const desktop = useMediaQuery("(min-width: 1024px)");
  const { open, hide } = useOverlay(QUESTIONS_OVERLAY);
  if (desktop) return <QuestionsView {...props} layout="panel" />;
  if (!open) return null;
  return (
    <FullScreen label="Questions à l'IA" onClose={hide}>
      <QuestionsView {...props} layout="screen" onClose={hide} />
    </FullScreen>
  );
}

type Message = ThreadMessage & { pending?: boolean };
/** Module ouvert, ou nouvelle question (id null tant que le serveur ne l'a pas créé). */
type Current = { kind: "new" } | { kind: "thread"; id: string | null };

const SEARCH_DELAY_MS = 400;
/** En dessous, on prévient l'élève qu'il lui reste peu de questions aujourd'hui. */
const LOW_QUOTA = 3;

function QuestionsView({
  sessionId,
  sessionTitle,
  initialThreads,
  initialQuestionsLeft,
  available,
  isAdmin,
  layout,
  onClose,
}: Props & { layout: "screen" | "panel"; onClose?: () => void }) {
  const [threads, setThreads] = useState(initialThreads);
  const [questionsLeft, setQuestionsLeft] = useState(initialQuestionsLeft);
  const [current, setCurrent] = useState<Current>({ kind: "new" });
  const [thread, setThread] = useState<ThreadSummary | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [listOpen, setListOpen] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const [draft, setDraft] = useState("");
  const [newShared, setNewShared] = useState(true);
  const [newAnonymous, setNewAnonymous] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ThreadSummary[]>([]);
  const [similar, setSimilar] = useState<ThreadSummary[]>([]);
  // Défilement : comme ChatGPT et Claude aujourd'hui, la page ne suit PAS la
  // réponse pendant qu'elle s'écrit (ça saccadait et empêchait de lire). À l'envoi,
  // la question remonte en haut de l'écran et la réponse s'écrit dessous, dans
  // une zone déjà assez haute ; l'élève fait défiler lui-même s'il le veut.
  const scrollRef = useRef<HTMLDivElement>(null);
  const exchangeRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  /** Position, dans `messages`, de la dernière question envoyée depuis cet écran. */
  const [exchangeStart, setExchangeStart] = useState<number | null>(null);
  /** Défilement à faire une fois les messages affichés (et une seule fois). */
  const pendingScroll = useRef<"end" | "exchange" | null>(null);

  useEffect(() => {
    const request = pendingScroll.current;
    const container = scrollRef.current;
    if (!request || !container) return;
    pendingScroll.current = null;
    if (request === "end") {
      container.scrollTop = container.scrollHeight;
      return;
    }
    const exchange = exchangeRef.current;
    if (exchange) container.scrollTo({ top: exchange.offsetTop - 16, behavior: "smooth" });
  }, [messages]);

  // La saisie grandit avec le texte jusqu'à INPUT_MAX_LINES lignes, puis défile.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const style = getComputedStyle(input);
    const max =
      parseFloat(style.lineHeight) * INPUT_MAX_LINES +
      parseFloat(style.paddingTop) +
      parseFloat(style.paddingBottom) +
      parseFloat(style.borderTopWidth) +
      parseFloat(style.borderBottomWidth);
    input.style.height = "auto";
    const wanted = input.scrollHeight + parseFloat(style.borderTopWidth) * 2;
    input.style.height = `${Math.min(wanted, max)}px`;
    input.style.overflowY = wanted > max ? "auto" : "hidden";
  }, [draft]);

  // Recherche dans la liste (le serveur cherche par mots, sans accents).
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

  // « Déjà demandé dans ta classe » pendant qu'on écrit une nouvelle question.
  const writingNew = current.kind === "new" && draft.trim().length >= CHAT.similarMinChars;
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

  const refreshList = useCallback(async () => {
    const result = await searchThreadsAction(sessionId, "");
    if (result.ok) setThreads(result.data);
  }, [sessionId]);

  const openThread = async (id: string) => {
    setError(null);
    setListOpen(false);
    setCurrent({ kind: "thread", id });
    setThread(threads.find((item) => item.id === id) ?? null);
    setMessages([]);
    setLoadingThread(true);
    const result = await openThreadAction(sessionId, id);
    setLoadingThread(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setThread(result.data.thread);
    setExchangeStart(null);
    pendingScroll.current = "end";
    setMessages(result.data.messages);
  };

  const startNew = () => {
    setListOpen(false);
    setCurrent({ kind: "new" });
    setThread(null);
    setExchangeStart(null);
    setMessages([]);
    setError(null);
  };

  const ask = async () => {
    const text = draft.trim();
    if (!text || streaming || questionsLeft === 0) return;
    const threadId = current.kind === "thread" ? current.id : null;
    setError(null);
    setDraft("");
    setSimilar([]);
    setStreaming(true);
    const stamp = Date.now();
    const questionId = `question-${stamp}`;
    const answerId = `answer-${stamp}`;
    if (threadId === null) setCurrent({ kind: "thread", id: null });
    setExchangeStart(threadId === null ? 0 : messages.length);
    pendingScroll.current = "exchange";
    setMessages((previous) => [
      ...(threadId === null ? [] : previous),
      { id: questionId, role: "user", content: text, pending: true },
      { id: answerId, role: "assistant", content: "", pending: true },
    ]);
    const result = await askQuestion(
      { sessionId, threadId, question: text, shared: newShared, anonymous: newAnonymous },
      {
        onThread: (id) => setCurrent({ kind: "thread", id }),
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
      setExchangeStart(null);
      if (threadId === null) setCurrent({ kind: "new" });
      return;
    }
    setQuestionsLeft((left) => Math.max(0, left - 1));
    // Relit le module (titre, compteurs) sans effacer la réponse affichée.
    const reloaded = await openThreadAction(sessionId, result.threadId);
    if (reloaded.ok) {
      setThread(reloaded.data.thread);
      setMessages(reloaded.data.messages);
    }
    void refreshList();
  };

  /** Applique une action serveur sur le module ouvert, puis le relit. */
  const run = async (
    key: string,
    action: () => Promise<{ ok: true } | { ok: false; message: string }>,
  ) => {
    if (busy || !thread) return;
    setBusy(key);
    setError(null);
    const result = await action();
    if (!result.ok) {
      setBusy(null);
      setError(result.message);
      return;
    }
    const reloaded = await openThreadAction(sessionId, thread.id);
    setBusy(null);
    if (reloaded.ok) setThread(reloaded.data.thread);
    void refreshList();
  };

  const fork = async () => {
    if (busy || !thread) return;
    setBusy("fork");
    setError(null);
    const result = await forkThreadAction(thread.id);
    setBusy(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    await openThread(result.data.threadId);
    void refreshList();
  };

  const inThread = current.kind === "thread";
  const mine = thread === null || thread.isMine;
  const title = listOpen
    ? "Questions de la classe"
    : inThread
      ? thread
        ? threadDisplayTitle(thread.title, thread.firstQuestion)
        : "Nouvelle question"
      : "Nouvelle question";
  const subtitle = listOpen || !thread ? sessionTitle : threadSubtitle(thread);
  const listed = searching ? searchResults : threads;
  const canAsk = available && (!inThread || mine);
  const showMenu =
    !listOpen &&
    (current.kind === "new" || (thread !== null && (thread.isMine || (isAdmin && thread.shared))));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ScreenBar>
        {layout === "screen" ? (
          <button
            type="button"
            aria-label={listOpen ? "Fermer la liste" : "Revenir à la séance"}
            onClick={listOpen ? () => setListOpen(false) : onClose}
            className={iconButtonClass}
          >
            {listOpen ? <IconClose size={22} /> : <IconChevronLeft size={22} />}
          </button>
        ) : null}
        <div className={cx("min-w-0 flex-1", layout === "panel" ? "px-2" : "px-1")}>
          <p className="truncate font-semibold">{title}</p>
          <p className="text-muted truncate text-[13px]">{subtitle}</p>
        </div>
        {!listOpen && inThread ? (
          <button
            type="button"
            aria-label="Nouvelle question"
            onClick={startNew}
            className={iconButtonClass}
          >
            <IconPlusSquare size={22} />
          </button>
        ) : null}
        {!listOpen ? (
          <button
            type="button"
            aria-label={`Questions de la classe (${threads.length})`}
            onClick={() => setListOpen(true)}
            className={cx(iconButtonClass, "relative")}
          >
            <IconMenu size={22} />
            {threads.length > 0 ? (
              <span className="bg-ink absolute top-1.5 right-1 min-w-4 rounded-full px-1 text-center text-[10px] leading-4 font-semibold text-white">
                {threads.length}
              </span>
            ) : null}
          </button>
        ) : null}
        {showMenu ? (
          <Menu label="Réglages de la question" trigger={<IconMore size={22} />}>
            {(close) =>
              current.kind === "new" || !thread ? (
                <>
                  <p className="text-muted px-3 pt-1 pb-1 text-[13px]">Ta prochaine question</p>
                  <MenuSwitch
                    checked={newShared}
                    onChange={setNewShared}
                    hint="Sinon, toi seul la vois (pas même les admins)."
                  >
                    Visible par la classe
                  </MenuSwitch>
                  <MenuSwitch
                    checked={newAnonymous}
                    onChange={setNewAnonymous}
                    disabled={!newShared}
                    hint="Personne ne voit ton prénom, pas même les admins."
                  >
                    Anonyme
                  </MenuSwitch>
                </>
              ) : (
                <>
                  {thread.isMine ? (
                    <>
                      <MenuSwitch
                        checked={thread.shared}
                        disabled={busy !== null}
                        onChange={(shared) =>
                          void run("visibility", () =>
                            setThreadVisibilityAction(thread.id, shared, thread.anonymous),
                          )
                        }
                        hint="Sinon, toi seul la vois (pas même les admins)."
                      >
                        Visible par la classe
                      </MenuSwitch>
                      <MenuSwitch
                        checked={thread.anonymous}
                        disabled={busy !== null || !thread.shared}
                        onChange={(anonymous) =>
                          void run("visibility", () =>
                            setThreadVisibilityAction(thread.id, thread.shared, anonymous),
                          )
                        }
                        hint="Personne ne voit ton prénom, pas même les admins."
                      >
                        Anonyme
                      </MenuSwitch>
                    </>
                  ) : null}
                  {isAdmin && thread.shared ? (
                    <MenuItem
                      disabled={busy !== null}
                      onSelect={() => {
                        close();
                        void run("hidden", () => setThreadHiddenAction(thread.id, !thread.hidden));
                      }}
                      hint={
                        thread.hidden
                          ? "Admin : la classe pourra de nouveau la lire."
                          : "Admin : la classe ne la verra plus. Une question anonyme reste anonyme."
                      }
                    >
                      {thread.hidden ? "Montrer à nouveau aux élèves" : "Cacher aux élèves"}
                    </MenuItem>
                  ) : null}
                </>
              )
            }
          </Menu>
        ) : null}
      </ScreenBar>

      {listOpen ? (
        <ThreadList
          threads={listed}
          searching={searching}
          query={query}
          onQuery={setQuery}
          onOpen={(id) => void openThread(id)}
          onNew={startNew}
        />
      ) : (
        <>
          <div
            ref={scrollRef}
            className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4"
          >
            {thread?.hidden ? (
              <Notice tone="info">Cette question est cachée aux élèves par un admin.</Notice>
            ) : null}
            {current.kind === "new" ? (
              <NewQuestionIntro
                sessionTitle={sessionTitle}
                threads={threads}
                onOpen={(id) => void openThread(id)}
                onList={() => setListOpen(true)}
              />
            ) : null}
            {loadingThread ? <Spinner className="text-subtle self-center" /> : null}
            {(exchangeStart === null ? messages : messages.slice(0, exchangeStart)).map(
              (message) => (
                <MessageBubble key={message.id} message={message} />
              ),
            )}
            {exchangeStart !== null ? (
              // Au moins la hauteur de l'écran : la question peut monter tout en haut
              // et la réponse grandir dessous sans que rien ne bouge.
              <div ref={exchangeRef} className="flex min-h-full shrink-0 flex-col gap-3">
                {messages.slice(exchangeStart).map((message) => (
                  <MessageBubble key={message.id} message={message} />
                ))}
              </div>
            ) : null}
          </div>

          <div className="border-line shrink-0 border-t px-3 pt-2 pb-[calc(0.5rem+var(--sheet-bottom))]">
            {error ? (
              <div className="pb-2">
                <Notice>{error}</Notice>
              </div>
            ) : null}
            {!available ? (
              <p className="text-muted py-2 text-sm">
                Les questions s&apos;ouvrent dès qu&apos;une fiche de la séance est lisible.
              </p>
            ) : thread && !thread.isMine ? (
              <div className="grid grid-cols-2 gap-2 py-1">
                <Button
                  variant={thread.usefulByMe ? "primary" : "secondary"}
                  aria-pressed={thread.usefulByMe}
                  pending={busy === "useful"}
                  onClick={() => void run("useful", () => toggleThreadUsefulAction(thread.id))}
                >
                  Utile{thread.usefulCount > 0 ? ` (${thread.usefulCount})` : ""}
                </Button>
                <Button variant="secondary" pending={busy === "fork"} onClick={() => void fork()}>
                  Continuer de mon côté
                </Button>
              </div>
            ) : canAsk ? (
              <>
                {writingNew && similar.length > 0 ? (
                  <div className="flex flex-col gap-1 pb-2">
                    <p className="text-muted text-[13px]">Déjà demandé dans ta classe :</p>
                    {similar.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void openThread(item.id)}
                        className="border-line hover:bg-surface min-h-11 rounded-md border px-3 py-2 text-left text-sm break-words"
                      >
                        {threadDisplayTitle(item.title, item.firstQuestion)}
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
                  <label htmlFor={`question-${layout}`} className="sr-only">
                    Ta question
                  </label>
                  <textarea
                    ref={inputRef}
                    id={`question-${layout}`}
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
                    placeholder={inThread ? "Une autre question…" : "Pose ta question…"}
                    className={cx(inputClass, "min-h-12 resize-none rounded-3xl py-3 leading-6")}
                    disabled={questionsLeft === 0}
                  />
                  <Button
                    type="submit"
                    aria-label="Envoyer"
                    className="size-12 shrink-0 rounded-full px-0"
                    disabled={!draft.trim() || questionsLeft === 0}
                    pending={streaming}
                  >
                    <IconArrowUp size={20} />
                  </Button>
                </form>
                {questionsLeft <= LOW_QUOTA ? (
                  <p className="text-muted px-1 pt-1.5 text-[13px]">
                    {questionsLeft === 0
                      ? "Plus de question pour aujourd'hui. Reviens demain."
                      : `Plus que ${questionsLeft} question${questionsLeft > 1 ? "s" : ""} aujourd'hui.`}
                  </p>
                ) : null}
              </>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

/** Lignes visibles de la saisie avant qu'elle ne défile (comme ChatGPT et Claude). */
const INPUT_MAX_LINES = 8;

function MessageBubble({ message }: { message: Message }) {
  return (
    <div
      className={cx(
        "max-w-[92%] rounded-2xl px-3.5 py-2.5",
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
  );
}

function NewQuestionIntro({
  sessionTitle,
  threads,
  onOpen,
  onList,
}: {
  sessionTitle: string;
  threads: ThreadSummary[];
  onOpen: (id: string) => void;
  onList: () => void;
}) {
  const others = threads.filter((thread) => !thread.isMine).slice(0, 3);
  return (
    <div className="flex flex-1 flex-col justify-end gap-4 pb-2">
      <div>
        <p className="text-[19px] leading-snug font-semibold break-words">
          Une question sur « {sessionTitle} » ?
        </p>
        <p className="text-muted mt-1 text-sm">
          L&apos;IA répond uniquement à partir des notes de ta classe et cite ses sources.
        </p>
      </div>
      {others.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-muted text-[13px]">Posées par ta classe</p>
          {others.map((thread) => (
            <button
              key={thread.id}
              type="button"
              onClick={() => onOpen(thread.id)}
              className="border-line hover:bg-surface min-h-11 rounded-md border px-3 py-2 text-left text-sm break-words"
            >
              {threadDisplayTitle(thread.title, thread.firstQuestion)}
            </button>
          ))}
          {threads.length > others.length ? (
            <button
              type="button"
              onClick={onList}
              className="text-accent min-h-11 self-start text-sm font-medium"
            >
              Voir toutes les questions ({threads.length})
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ThreadList({
  threads,
  searching,
  query,
  onQuery,
  onOpen,
  onNew,
}: {
  threads: ThreadSummary[];
  searching: boolean;
  query: string;
  onQuery: (value: string) => void;
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 py-3">
      <label className="relative block shrink-0">
        <span className="sr-only">Chercher une question</span>
        <IconSearch
          size={18}
          className="text-subtle pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Chercher une question"
          className={cx(inputClass, "pl-10")}
        />
      </label>
      <Button variant="secondary" className="shrink-0" onClick={onNew}>
        <IconPlusSquare size={18} />
        Nouvelle question
      </Button>
      <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
        {threads.length === 0 ? (
          <li className="text-muted text-sm">
            {searching
              ? "Aucune question ne correspond."
              : "Pas encore de question sur cette séance."}
          </li>
        ) : (
          threads.map((thread) => (
            <li key={thread.id}>
              <button
                type="button"
                onClick={() => onOpen(thread.id)}
                className="border-line hover:bg-surface flex min-h-12 w-full flex-col gap-1 rounded-md border px-3 py-2.5 text-left"
              >
                <span className="font-medium break-words">
                  {threadDisplayTitle(thread.title, thread.firstQuestion)}
                </span>
                <span className="text-muted flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
                  <span>{threadListAuthor(thread)}</span>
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
                  {!thread.shared ? <Badge>Privée</Badge> : null}
                  {thread.hidden ? <Badge tone="warn">Cachée aux élèves</Badge> : null}
                </span>
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
