"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SessionWithNotes } from "@/lib/data/notes";
import { FicheFeed } from "@/components/notes/fiche-feed";
import { AddNoteFlow, AddNoteTrigger } from "@/components/notes/add-note-flow";
import { AutoRefresh } from "@/components/auto-refresh";
import { NewChannel } from "./channel-nav";
import { LinkPendingDot } from "@/components/link-pending";
import { EmptyState, LinkButton, cx } from "@/components/ui";
import { IconChevronRight, IconPlus } from "@/components/icons";
import { pickDefaultSession } from "@/lib/rules/session-default";
import { formatSessionDate } from "@/lib/rules/time";

type Channel = { id: string; name: string };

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
  initialChannelId,
  today,
  now,
}: {
  groupId: string;
  groupName: string;
  channels: Channel[];
  sessions: SessionWithNotes[];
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
  const channel = channels.find((item) => item.id === channelId) ?? channels[0];
  if (!channel) return null;

  const channelSessions = sessions.filter((session) => session.channelId === channel.id);
  const pending = sessions.some((session) =>
    session.notes.some((note) => note.status === "pending"),
  );

  const switchTo = (id: string) => {
    if (id === channel.id) return;
    window.history.pushState(null, "", `/g/${groupId}/${id}`);
    window.scrollTo({ top: 0 });
  };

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
          <Link href="/groupes" className="text-muted text-[13px] lg:hidden">
            {groupName}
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
              "inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium",
              item.id === channel.id ? "border-ink bg-ink text-white" : "border-line text-ink",
            )}
          >
            {item.name}
          </button>
        ))}
        <NewChannel groupId={groupId} compact />
      </nav>

      {channelSessions.length === 0 ? (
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
    </div>
  );
}
