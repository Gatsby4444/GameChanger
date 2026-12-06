"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  deleteChatMessageAction,
  listChatMembersAction,
  listChatMessagesAction,
  markChannelSeenAction,
  sendChatMessageAction,
  setChatMembershipAction,
} from "@/app/actions/chat";
import type { ChatMember, ChatMessage } from "@/lib/data/chat";
import { useChatChanges } from "@/lib/realtime/chat";
import { settle } from "@/lib/settle";
import { formatRelative } from "@/lib/rules/time";
import { CHANNEL_CHAT } from "@/config/app";
import { Menu, MenuItem, useKeyboardInset } from "@/components/overlay";
import { useAutoGrow } from "@/components/use-auto-grow";
import { Avatar, Button, Notice, Spinner, cx, inputClass } from "@/components/ui";
import { IconArrowUp, IconMore } from "@/components/icons";

// Chat d'une matière (maquette validée par Jay) : toute la classe le lit ; il
// faut le rejoindre pour écrire et avoir les pastilles. Menu « ⋯ » : membres,
// couper les pastilles, quitter. Les messages arrivent en direct (canal privé).

/** Écart au bas de la page sous lequel on suit les nouveaux messages. */
const STICK_TO_BOTTOM_PX = 160;

function isNearBottom(): boolean {
  return (
    window.innerHeight + window.scrollY >=
    document.documentElement.scrollHeight - STICK_TO_BOTTOM_PX
  );
}

export function ChannelChat({
  channelId,
  channelName,
  joined,
  muted,
  members,
}: {
  channelId: string;
  channelName: string;
  joined: boolean;
  muted: boolean;
  members: number;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loadedAt, setLoadedAt] = useState(() => new Date().toISOString());
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [memberList, setMemberList] = useState<ChatMember[] | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const firstLoad = useRef(true);
  const keyboard = useKeyboardInset();
  useAutoGrow(inputRef, draft, CHANNEL_CHAT.inputMaxLines);

  /** Affiche les derniers messages lus ; garde ceux, plus anciens, déjà chargés. */
  const apply = useCallback(
    (result: Awaited<ReturnType<typeof listChatMessagesAction>>, nearBottom: boolean) => {
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const latest = result.data;
      setMessages((previous) => {
        const oldest = latest[0]?.createdAt;
        const kept = oldest && previous ? previous.filter((m) => m.createdAt < oldest) : [];
        return [...kept, ...latest];
      });
      setLoadedAt(new Date().toISOString());
      if (firstLoad.current) {
        firstLoad.current = false;
        setHasOlder(latest.length >= CHANNEL_CHAT.pageSize);
      }
      if (joined) void markChannelSeenAction(channelId, true).catch(() => undefined);
      if (nearBottom || latest.length === 0) {
        requestAnimationFrame(() =>
          window.scrollTo({ top: document.documentElement.scrollHeight }),
        );
      }
    },
    [channelId, joined],
  );

  /** Relit les derniers messages (au chargement, à chaque annonce de la base, après un envoi). */
  const refresh = useCallback(async () => {
    const nearBottom = isNearBottom();
    apply(await settle(listChatMessagesAction(channelId)), nearBottom);
  }, [apply, channelId]);

  useEffect(() => {
    let stale = false;
    void settle(listChatMessagesAction(channelId)).then((result) => {
      if (!stale) apply(result, true);
    });
    return () => {
      stale = true;
    };
  }, [apply, channelId]);
  useChatChanges(channelId, () => void refresh());

  const loadOlder = async () => {
    const oldest = messages?.[0];
    if (!oldest || loadingOlder) return;
    setLoadingOlder(true);
    const before = document.documentElement.scrollHeight;
    const result = await settle(listChatMessagesAction(channelId, oldest.createdAt));
    setLoadingOlder(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setHasOlder(result.data.length >= CHANNEL_CHAT.pageSize);
    setMessages((previous) => [...result.data, ...(previous ?? [])]);
    // La page garde le même message sous les yeux.
    requestAnimationFrame(() =>
      window.scrollBy({ top: document.documentElement.scrollHeight - before }),
    );
  };

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    const result = await settle(sendChatMessageAction({ channelId, body }));
    setSending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setDraft("");
    await refresh();
    requestAnimationFrame(() =>
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" }),
    );
  };

  const membership = async (change: "join" | "leave" | "mute" | "unmute") => {
    setBusy(change);
    setError(null);
    const result = await settle(setChatMembershipAction(channelId, change));
    setBusy(null);
    if (!result.ok) setError(result.message);
    else router.refresh();
  };

  const remove = async (message: ChatMessage) => {
    setBusy(message.id);
    const result = await settle(deleteChatMessageAction(message.id));
    setBusy(null);
    setSelected(null);
    if (!result.ok) setError(result.message);
    else await refresh();
  };

  const showMembers = async () => {
    const result = await settle(listChatMembersAction(channelId));
    if (result.ok) setMemberList(result.data);
    else setError(result.message);
  };

  return (
    <div className="flex flex-col">
      <div className="border-surface-2 flex items-center gap-2 border-b pb-2">
        <p className="text-muted min-w-0 flex-1 truncate text-sm">
          Chat de {channelName} · {members} membre{members > 1 ? "s" : ""}
        </p>
        {joined ? (
          <Menu label="Options du chat" trigger={<IconMore size={20} />}>
            {(close) => (
              <>
                <MenuItem
                  onSelect={() => {
                    close();
                    void showMembers();
                  }}
                >
                  Membres du chat ({members})
                </MenuItem>
                <MenuItem
                  hint={
                    muted
                      ? "Le point bleu revient sur la matière."
                      : "Tu restes dans le chat, sans point bleu."
                  }
                  onSelect={() => {
                    close();
                    void membership(muted ? "unmute" : "mute");
                  }}
                >
                  {muted ? "Rétablir les pastilles" : "Couper les pastilles"}
                </MenuItem>
                <MenuItem
                  tone="danger"
                  onSelect={() => {
                    close();
                    void membership("leave");
                  }}
                >
                  Quitter le chat
                </MenuItem>
              </>
            )}
          </Menu>
        ) : null}
      </div>

      {memberList ? (
        <div className="bg-surface mt-3 rounded-xl p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Membres du chat</p>
            <button
              type="button"
              onClick={() => setMemberList(null)}
              className="text-muted min-h-11 px-2 text-sm"
            >
              Fermer
            </button>
          </div>
          <ul className="mt-1 flex flex-col gap-2">
            {memberList.map((member, index) => (
              <li key={index} className="flex items-center gap-2.5 text-[15px]">
                <Avatar name={member.firstName ?? "?"} src={member.avatarUrl} size={30} />
                {member.isMe ? "Toi" : (member.firstName ?? "Un élève")}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 py-4">
        {hasOlder ? (
          <Button
            variant="ghost"
            size="sm"
            className="self-center"
            pending={loadingOlder}
            onClick={() => void loadOlder()}
          >
            Messages précédents
          </Button>
        ) : null}
        {messages === null ? (
          <Spinner className="text-subtle self-center" />
        ) : messages.length === 0 ? (
          <p className="text-muted py-6 text-center text-sm">
            Aucun message pour l&apos;instant.
            {joined ? " Lance la discussion !" : ""}
          </p>
        ) : (
          messages.map((message) => (
            <ChatBubble
              key={message.id}
              message={message}
              now={loadedAt}
              selected={selected === message.id}
              deleting={busy === message.id}
              onSelect={() =>
                message.canDelete
                  ? setSelected((value) => (value === message.id ? null : message.id))
                  : undefined
              }
              onDelete={() => void remove(message)}
            />
          ))
        )}
      </div>

      {/* Collée au-dessus de la barre du bas, ou du clavier quand il est ouvert. */}
      <div
        className="bg-bg border-line sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] -mx-4 border-t px-3 pt-2 pb-2 lg:bottom-0 lg:mx-0"
        style={keyboard > 0 ? { bottom: keyboard } : undefined}
      >
        {error ? (
          <div className="pb-2">
            <Notice>{error}</Notice>
          </div>
        ) : null}
        {joined ? (
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <label htmlFor={`chat-${channelId}`} className="sr-only">
              Ton message
            </label>
            <textarea
              ref={inputRef}
              id={`chat-${channelId}`}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={1}
              maxLength={CHANNEL_CHAT.maxChars}
              placeholder="Écris un message…"
              className={cx(inputClass, "min-h-12 resize-none rounded-3xl py-3 leading-6")}
            />
            <Button
              type="submit"
              aria-label="Envoyer"
              className="size-12 shrink-0 rounded-full px-0"
              disabled={!draft.trim()}
              pending={sending}
            >
              <IconArrowUp size={20} />
            </Button>
          </form>
        ) : (
          <div className="flex flex-col gap-2 py-1">
            <p className="text-muted text-center text-sm">
              Rejoins le chat de {channelName} pour écrire et voir les nouveautés de la matière.
            </p>
            <Button
              size="lg"
              block
              pending={busy === "join"}
              onClick={() => void membership("join")}
            >
              Rejoindre le chat
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function ChatBubble({
  message,
  now,
  selected,
  deleting,
  onSelect,
  onDelete,
}: {
  message: ChatMessage;
  now: string;
  selected: boolean;
  deleting: boolean;
  onSelect: () => void;
  onDelete: () => void;
}) {
  const when = formatRelative(new Date(message.createdAt), new Date(now));
  const bubble = (
    <button
      type="button"
      onClick={onSelect}
      className={cx(
        "rounded-2xl px-3 py-2 text-left text-[15px] leading-snug break-words whitespace-pre-wrap",
        message.isMine ? "bg-ink text-white" : "bg-surface",
        message.canDelete ? "cursor-pointer" : "cursor-default",
      )}
    >
      {message.body}
    </button>
  );
  const deleteButton = selected ? (
    <button
      type="button"
      onClick={onDelete}
      disabled={deleting}
      className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold text-red-700"
    >
      {deleting ? <Spinner /> : null}
      Supprimer le message
    </button>
  ) : null;

  if (message.isMine) {
    return (
      <div className="flex max-w-[80%] flex-col items-end gap-1 self-end">
        <p className="text-muted px-1 text-[12px]">Toi · {when}</p>
        {bubble}
        {deleteButton}
      </div>
    );
  }
  return (
    <div className="flex max-w-[85%] items-end gap-2 self-start">
      <Avatar name={message.authorName ?? "?"} src={message.authorAvatarUrl} size={30} />
      <div className="flex min-w-0 flex-col items-start gap-1">
        <p className="text-muted px-1 text-[12px]">
          {message.authorName ?? "Un élève"} · {when}
        </p>
        {bubble}
        {deleteButton}
      </div>
    </div>
  );
}
