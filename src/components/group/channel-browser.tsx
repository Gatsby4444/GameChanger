"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SessionWithNotes } from "@/lib/data/notes";
import type { ChannelStatus } from "@/lib/data/chat";
import type { ClassDecor } from "@/lib/data/flows";
import { classDecorStyle } from "@/components/flows/item-art";
import { markChannelSeenAction } from "@/app/actions/chat";
import { ChannelChat } from "./channel-chat";
import { FicheFeed } from "@/components/notes/fiche-feed";
import { AddNoteFlow, AddNoteTrigger } from "@/components/notes/add-note-flow";
import { AutoRefresh } from "@/components/auto-refresh";
import { FullScreen, useKeyboardOpen, useMediaQuery, useOverlay } from "@/components/overlay";
import { NewChannel } from "./channel-nav";
import { LinkPendingDot } from "@/components/link-pending";
import { EmptyState, LinkButton, cx } from "@/components/ui";
import { IconChevronRight, IconPlus } from "@/components/icons";
import { pickDefaultSession } from "@/lib/rules/session-default";
import { formatSessionDate } from "@/lib/rules/time";

type Channel = { id: string; name: string };

/**
 * Chat ouvert, dans l'adresse (« ?vue=chat ») : le bouton retour du téléphone le
 * referme, le rechargement le garde. Téléphone : écran plein ; ordinateur : dans la page.
 */
const CHAT_OVERLAY = "chat";
type Tab = "cours" | "chat";

const NO_STATUS: Omit<ChannelStatus, "channelId"> = {
  joined: false,
  muted: false,
  chatMembers: 0,
  hasNew: false,
  unreadMessages: 0,
};

/** Au-delà de ce défilement, le bouton flottant se réduit à un « + ». */
const SCROLL_COMPACT_PX = 80;

/** Vrai quand la page a défilé de plus de `px` pixels. */
function useScrolledPast(px: number): boolean {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("scroll", onChange, { passive: true });
      return () => window.removeEventListener("scroll", onChange);
    },
    () => window.scrollY > px,
    () => false,
  );
}

/**
 * Les salons d'une classe sur UNE page : toutes les matières sont chargées
 * ensemble, et changer de matière ne fait que changer l'affichage (aucun
 * chargement). L'adresse suit le salon affiché, donc le bouton retour et le
 * rechargement de la page retombent sur la bonne matière.
 */
export function ChannelBrowser({
  groupId,
  groupName,
  channels,
  sessions,
  statuses,
  decor,
  initialChannelId,
  today,
  now,
}: {
  groupId: string;
  groupName: string;
  channels: Channel[];
  sessions: SessionWithNotes[];
  /** Chat rejoint, pastilles coupées, nouveautés : par matière (fourni par le serveur). */
  statuses: ChannelStatus[];
  /** Décor et niveau de la classe (Flows) : bannière en haut de la page. */
  decor: ClassDecor;
  initialChannelId: string;
  today: string;
  /** Instant de référence pour « il y a 2 h » (fourni par le serveur). */
  now: string;
}) {
  const scrolled = useScrolledPast(SCROLL_COMPACT_PX);
  // Le salon affiché vient de l'adresse (qui change sans recharger la page).
  const pathname = usePathname();
  const fromPath = channels.find((item) => pathname.endsWith(`/${item.id}`))?.id;
  const channelId = fromPath ?? initialChannelId;
  const chat = useOverlay(CHAT_OVERLAY);
  const desktop = useMediaQuery("(min-width: 1024px)");
  // Clavier ouvert (nom d'un nouveau salon) : le bouton flottant s'efface.
  const keyboard = useKeyboardOpen();
  const tab: Tab = chat.open ? "chat" : "cours";
  // Matières déjà ouvertes sur cette page (Cours) et chats déjà lus : leur pastille
  // s'éteint tout de suite, sans attendre un nouveau chargement.
  const [visited, setVisited] = useState<ReadonlySet<string>>(() => new Set([initialChannelId]));
  const [chatSeen, setChatSeen] = useState<ReadonlySet<string>>(
    () => new Set(tab === "chat" ? [initialChannelId] : []),
  );
  const statusOf = (id: string): Omit<ChannelStatus, "channelId"> =>
    statuses.find((status) => status.channelId === id) ?? NO_STATUS;
  const joinedHere = statusOf(channelId).joined;

  // Cours affiché d'une matière dont on a rejoint le chat : ses fiches sont vues.
  // (Le chat marque lui-même ses messages comme lus.)
  useEffect(() => {
    if (tab === "cours" && joinedHere)
      void markChannelSeenAction(channelId, false).catch(() => undefined);
  }, [channelId, tab, joinedHere]);

  const channel = channels.find((item) => item.id === channelId) ?? channels[0];
  if (!channel) return null;
  const status = statusOf(channel.id);
  const showDot = (id: string) => {
    const other = statusOf(id);
    return (
      id !== channel.id &&
      other.joined &&
      !other.muted &&
      ((other.hasNew && !visited.has(id)) || (other.unreadMessages > 0 && !chatSeen.has(id)))
    );
  };
  const unreadHere = tab === "chat" || chatSeen.has(channel.id) ? 0 : status.unreadMessages;

  const channelSessions = sessions.filter((session) => session.channelId === channel.id);
  const pending = sessions.some((session) =>
    session.notes.some((note) => note.status === "pending"),
  );

  const switchTo = (id: string) => {
    if (id === channel.id) return;
    setVisited((previous) => new Set(previous).add(id));
    window.history.pushState(null, "", `/g/${groupId}/${id}`);
    window.scrollTo({ top: 0 });
  };
  const switchTab = (next: Tab) => {
    if (next === tab) return;
    if (next === "chat") {
      setChatSeen((previous) => new Set(previous).add(channel.id));
      chat.show();
    } else {
      setVisited((previous) => new Set(previous).add(channel.id));
      chat.hide();
    }
  };
  const chatView = (layout: "screen" | "inline") => (
    <ChannelChat
      // Clé propre au chat : l'écran d'ajout, au même niveau, a déjà `channel.id`.
      key={`chat-${channel.id}`}
      channelId={channel.id}
      channelName={channel.name}
      joined={status.joined}
      muted={status.muted}
      members={status.chatMembers}
      layout={layout}
      onClose={() => switchTab("cours")}
    />
  );

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <AutoRefresh active={pending} />
      {/* Une clé par salon : l'écran d'ajout repart de zéro en changeant de matière. */}
      <AddNoteFlow
        key={channel.id}
        groupId={groupId}
        channelId={channel.id}
        channelName={channel.name}
        sessions={channelSessions.map((session) => ({
          id: session.id,
          title: session.title,
          date: session.date,
        }))}
        defaultSessionId={pickDefaultSession(channelSessions, today, undefined).sessionId}
        suggestSession
        today={today}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {/* La classe : sa bannière débloquée et son niveau ; ouvre ses Flows. */}
          <Link
            href={`/g/${groupId}/flows`}
            className="mb-1.5 inline-flex min-h-9 max-w-full items-center gap-2 rounded-full py-1 pr-2 pl-3 text-[13px] font-semibold text-white"
            style={classDecorStyle(decor)}
          >
            <span className="truncate">{groupName}</span>
            <span className="shrink-0 rounded-full bg-white/25 px-2 py-0.5 text-[12px] font-bold">
              Niv. {decor.level}
            </span>
            <IconChevronRight size={14} />
          </Link>
          <h1 className="text-[22px] leading-tight font-semibold tracking-tight break-words">
            # {channel.name}
          </h1>
        </div>
        <div className="flex shrink-0 gap-2">
          <LinkButton
            href={`/g/${groupId}/inviter`}
            variant="secondary"
            size="sm"
            className="lg:hidden"
          >
            Inviter
          </LinkButton>
          <LinkButton
            href={`/g/${groupId}/reglages`}
            variant="secondary"
            size="sm"
            className="lg:hidden"
            aria-label="Réglages de la classe"
          >
            Réglages
          </LinkButton>
          <div className="hidden lg:block">
            <AddNoteTrigger>
              <IconPlus size={18} />
              Ajouter mes notes
            </AddNoteTrigger>
          </div>
        </div>
      </div>

      <nav
        aria-label="Salons"
        className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 lg:hidden"
      >
        {channels.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={item.id === channel.id ? "page" : undefined}
            onClick={() => switchTo(item.id)}
            className={cx(
              "relative inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium",
              item.id === channel.id ? "border-ink bg-ink text-white" : "border-line text-ink",
            )}
          >
            {item.name}
            {showDot(item.id) ? (
              <span
                aria-label="Nouveauté"
                className="bg-accent border-bg absolute top-1 right-1.5 size-2.5 rounded-full border-2"
              />
            ) : null}
          </button>
        ))}
        <NewChannel groupId={groupId} compact />
      </nav>

      <div
        role="tablist"
        aria-label="Cours ou chat"
        className="bg-surface grid grid-cols-2 rounded-md p-1"
      >
        {(["cours", "chat"] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            // Sur téléphone, le chat s'ouvre par-dessus : l'onglet Cours reste sélectionné.
            aria-selected={(desktop ? tab : "cours") === value}
            onClick={() => switchTab(value)}
            className={cx(
              "flex min-h-11 items-center justify-center gap-1.5 rounded-[8px] text-[15px]",
              (desktop ? tab : "cours") === value
                ? "bg-bg text-ink font-semibold shadow-sm"
                : "text-muted font-medium",
            )}
          >
            {value === "cours" ? "Cours" : "Chat"}
            {value === "chat" && unreadHere > 0 ? (
              <span
                aria-label={`${unreadHere} nouveau${unreadHere > 1 ? "x" : ""} message${unreadHere > 1 ? "s" : ""}`}
                className="bg-accent min-w-5 rounded-full px-1.5 text-center text-[11px] leading-5 font-semibold text-white"
              >
                {unreadHere > 99 ? "99+" : unreadHere}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === "chat" && !desktop ? (
        <FullScreen label={`Chat de ${channel.name}`} onClose={() => switchTab("cours")}>
          {chatView("screen")}
        </FullScreen>
      ) : null}

      {tab === "chat" && desktop ? (
        chatView("inline")
      ) : channelSessions.length === 0 ? (
        <EmptyState
          title="Aucune séance pour l'instant"
          action={<AddNoteTrigger size="lg">Ajouter mes notes</AddNoteTrigger>}
        >
          Dépose la photo de tes notes du dernier cours : dès 3 fiches, l&apos;IA en fait un cours
          complet pour toute la classe.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          {channelSessions.map((session) => (
            <section key={session.id} className="flex flex-col gap-2">
              <Link
                href={`/g/${groupId}/${channel.id}/s/${session.id}`}
                className="group flex min-h-11 items-center justify-between gap-3 rounded-md"
              >
                <div className="min-w-0">
                  <p className="text-muted text-[13px]">{formatSessionDate(session.date)}</p>
                  <h2 className="truncate font-semibold group-hover:underline">{session.title}</h2>
                </div>
                <span className="text-accent inline-flex shrink-0 items-center gap-1 text-sm font-medium">
                  <LinkPendingDot />
                  Cours IA
                  <IconChevronRight size={16} />
                </span>
              </Link>
              <div className="-mx-4 lg:mx-0">
                <FicheFeed
                  fiches={session.notes}
                  sessionTitle={session.title}
                  channelName={channel.name}
                  now={now}
                />
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Bouton flottant sur mobile : réduit à un « + » rond dès qu'on fait défiler
          (comme Gmail), pour ne pas cacher les boutons des fiches. */}
      {(tab === "chat" && desktop) || keyboard ? null : (
        <AddNoteTrigger
          size="lg"
          label="Ajouter mes notes"
          className={cx(
            "fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 rounded-full shadow-lg lg:hidden",
            scrolled && "size-14 px-0",
          )}
        >
          <IconPlus size={scrolled ? 24 : 20} />
          {scrolled ? null : "Ajouter mes notes"}
        </AddNoteTrigger>
      )}
    </div>
  );
}
