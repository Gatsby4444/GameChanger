import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChannelPills } from "@/components/group/channel-nav";
import { NoteCard } from "@/components/notes/note-card";
import { AutoRefresh } from "@/components/auto-refresh";
import { EmptyState, LinkButton, PageSkeleton, buttonClass, cx } from "@/components/ui";
import { IconChevronRight, IconPlus } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { getGroup, listChannels } from "@/lib/data/groups";
import { listChannelSessions } from "@/lib/data/notes";
import { formatSessionDate } from "@/lib/rules/time";

type Params = Promise<{ groupId: string; channelId: string }>;

export default function ChannelPage({ params }: { params: Params }) {
  return (
    <main className="px-4 pt-5 pb-24 lg:px-0 lg:pt-8 lg:pb-10">
      <Suspense fallback={<PageSkeleton />}>
        <Channel params={params} />
      </Suspense>
    </main>
  );
}

async function Channel({ params }: { params: Params }) {
  const { groupId, channelId } = await params;
  await requireReadyProfile(`/g/${groupId}/${channelId}`);
  const [group, channels] = await Promise.all([getGroup(groupId), listChannels(groupId)]);
  const channel = channels.find((item) => item.id === channelId);
  if (!group || !channel) notFound();
  const sessions = await listChannelSessions(channelId);
  const pending = sessions.some((session) =>
    session.notes.some((note) => note.status === "pending"),
  );
  const addHref = `/g/${groupId}/${channelId}/ajouter`;

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <AutoRefresh active={pending} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/groupes" className="text-muted text-[13px] lg:hidden">
            {group.name}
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
            <LinkButton href={addHref}>
              <IconPlus size={18} />
              Ajouter mes notes
            </LinkButton>
          </div>
        </div>
      </div>

      <ChannelPills groupId={groupId} channels={channels} />

      {sessions.length === 0 ? (
        <EmptyState
          title="Aucune séance pour l'instant"
          action={
            <LinkButton href={addHref} size="lg">
              Ajouter mes notes
            </LinkButton>
          }
        >
          Dépose la photo de tes notes du dernier cours : dès 3 fiches, l&apos;IA en fait un cours
          complet pour toute la classe.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          {sessions.map((session) => (
            <section key={session.id} className="flex flex-col gap-2">
              <Link
                href={`/g/${groupId}/${channelId}/s/${session.id}`}
                className="group flex min-h-11 items-center justify-between gap-3 rounded-md"
              >
                <div className="min-w-0">
                  <p className="text-muted text-[13px]">{formatSessionDate(session.date)}</p>
                  <h2 className="truncate font-semibold group-hover:underline">{session.title}</h2>
                </div>
                <span className="text-accent inline-flex shrink-0 items-center gap-1 text-sm font-medium">
                  Cours IA
                  <IconChevronRight size={16} />
                </span>
              </Link>
              {session.notes.length === 0 ? (
                <p className="text-muted text-sm">Pas encore de fiche.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {session.notes.map((note) => (
                    <NoteCard key={note.id} note={note} groupId={groupId} />
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Bouton flottant sur mobile. */}
      <Link
        href={addHref}
        className={cx(
          buttonClass("primary", "lg"),
          "fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 rounded-full shadow-lg lg:hidden",
        )}
      >
        <IconPlus size={20} />
        Ajouter mes notes
      </Link>
    </div>
  );
}
