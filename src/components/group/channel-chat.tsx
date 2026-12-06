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
import { Menu, MenuItem, ScreenBar, iconButtonClass } from "@/components/overlay";
import { useAutoGrow } from "@/components/use-auto-grow";
import { Avatar, Button, Notice, Spinner, cx, inputClass } from "@/components/ui";
import { IconArrowUp, IconChevronLeft, IconMore } from "@/components/icons";
import { ReactionPicker, ReactionPills, useReaction } from "@/components/reactions/reactions";

// Chat d'une matière : toute la classe le lit ; il faut le rejoindre pour écrire
// et avoir les pastilles. Menu « ⋯ » : membres, couper les pastilles, quitter.
// Les messages arrivent en direct (canal privé).
// Sur téléphone, il s'ouvre en écran plein (une ligne en haut, les messages, la
// saisie en bas, collée au clavier) ; sur ordinateur, dans la page. Dans les
// deux cas, seuls les messages défilent, dans leur propre zone.

/** Écart au bas de la zone des messages sous lequel on suit les nouveaux messages. */
const STICK_TO_BOTTOM_PX = 160;

function isNearBottom(scroller: HTMLElement | null): boolean {
  if (!scroller) return true;
  return scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - STICK_TO_BOTTOM_PX;
}

function scrollToEnd(scroller: HTMLElement | null, smooth = false): void {
  scroller?.scrollTo({ top: scroller.scrollHeight, behavior: smooth ? "smooth" : "auto" });
}

export function ChannelChat({
  channelId,
  channelName,
  joined,
  muted,
  members,
  layout,
  onClose,
}: {
  channelId: string;
  channelName: string;
  joined: boolean;
  muted: boolean;
  members: number;
  /** « screen » : écran plein du téléphone (avec bouton retour) ; « inline » : dans la page. */
  layout: "screen" | "inline";
  onClose?: () => void;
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
  const scrollerRef = useRef<HTMLDivElement>(null);
  const firstLoad = useRef(true);
  // Vrai tant qu'on lit le bas du fil : la zone qui rétrécit (clavier qui
  // s'ouvre) ou un nouveau message gardent alors le dernier message en vue.
  const stuck = useRef(true);
  useAutoGrow(inputRef, draft, CHANNEL_CHAT.inputMaxLines);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const onScroll = () => {
      stuck.current = isNearBottom(scroller);
    };
    const observer = new ResizeObserver(() => {
      if (stuck.current) scrollToEnd(scroller);
    });
    scroller.addEventListener("scroll", onScroll, { passive: true });
    observer.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, []);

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
        requestAnimationFrame(() => scrollToEnd(scrollerRef.current));
      }
    },
    [channelId, joined],
  );

  /** Relit les derniers messages (au chargement, à chaque annonce de la base, après un envoi). */
  const refresh = useCallback(async () => {
    const nearBottom = isNearBottom(scrollerRef.current);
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
    const scroller = scrollerRef.current;
    const before = scroller?.scrollHeight ?? 0;
    const result = await settle(listChatMessagesAction(channelId, oldest.createdAt));
    setLoadingOlder(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setHasOlder(result.data.length >= CHANNEL_CHAT.pageSize);
    setMessages((previous) => [...result.data, ...(previous ?? [])]);
    // Le même message reste sous les yeux.
    requestAnimationFrame(() => scroller?.scrollBy({ top: scroller.scrollHeight - before }));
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
    requestAnimationFrame(() => scrollToEnd(scrollerRef.current, true));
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
    <div
      className={cx(
        "flex min-h-0 flex-col",
        layout === "screen"
          ? "flex-1"
          : "border-line h-[calc(100dvh-16rem)] min-h-96 rounded-lg border",
      )}
    >
      <ScreenBar>
        {layout === "screen" ? (
          <button
            type="button"
            aria-label="Retour à la matière"
            onClick={onClose}
            className={iconButtonClass}
          >
            <IconChevronLeft size={22} />
          </button>
        ) : null}
        <div className="min-w-0 flex-1 px-2">
          <p className="truncate font-semibold"># {channelName}</p>
          <p className="text-muted truncate text-[13px]">
            Chat · {members} membre{members > 1 ? "s" : ""}
          </p>
        </div>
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
      </ScreenBar>

      <div ref={scrollerRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">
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
          ) : (
            messages.map((message) => (
              <ChatBubble
                key={message.id}
                message={message}
                now={loadedAt}
                selected={selected === message.id}
                deleting={busy === message.id}
                onSelect={() => setSelected((value) => (value === message.id ? null : message.id))}
                onPicked={() => setSelected(null)}
                onDelete={() => void remove(message)}
              />
            ))
          )}
        </div>
      </div>

      {/* Pied de l'écran : la hauteur de l'écran plein suit la zone visible, donc la
          saisie reste juste au-dessus du clavier. */}
      <div
        className={cx(
          "bg-bg border-line shrink-0 border-t px-3 pt-2",
          layout === "screen" ? "pb-[calc(0.5rem+var(--sheet-bottom))]" : "pb-2",
        )}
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
          <div className="py-1">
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
  onPicked,
  onDelete,
}: {
  message: ChatMessage;
  now: string;
  selected: boolean;
  deleting: boolean;
  onSelect: () => void;
  onPicked: () => void;
  onDelete: () => void;
}) {
  const when = formatRelative(new Date(message.createdAt), new Date(now));
  const { summary, touch, burst } = useReaction("message", message.id, message.reactions);
  const align = message.isMine ? "end" : "start";
  // Toucher une bulle (comme un appui long sur Messenger) ouvre la rangée d'emojis.
  const picker = selected ? (
    <ReactionPicker
      mine={summary.mine}
      onPick={(emoji) => {
        touch(emoji);
        onPicked();
      }}
      className={message.isMine ? "origin-bottom-right" : "origin-bottom-left"}
    />
  ) : null;
  const pills = <ReactionPills summary={summary} onTouch={touch} burst={burst} align={align} />;
  const bubble = (
    <button
      type="button"
      onClick={onSelect}
      className={cx(
        "cursor-pointer rounded-2xl px-3 py-2 text-left text-[15px] leading-snug break-words whitespace-pre-wrap transition-transform active:scale-[0.97]",
        message.isMine ? "bg-accent text-on-accent" : "bg-surface",
      )}
    >
      {message.body}
    </button>
  );
  const deleteButton =
    selected && message.canDelete ? (
      <button
        type="button"
        onClick={onDelete}
        disabled={deleting}
        className="text-danger-ink inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold"
      >
        {deleting ? <Spinner /> : null}
        Supprimer le message
      </button>
    ) : null;

  if (message.isMine) {
    return (
      <div className="flex max-w-[80%] flex-col items-end gap-1 self-end">
        <p className="text-muted px-1 text-[12px]">Toi · {when}</p>
        {picker}
        {bubble}
        {pills}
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
        {picker}
        {bubble}
        {pills}
        {deleteButton}
      </div>
    </div>
  );
}
