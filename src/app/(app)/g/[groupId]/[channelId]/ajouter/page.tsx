import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddNoteForm } from "@/components/notes/add-note-form";
import { PageSkeleton } from "@/components/ui";
import { IconChevronLeft } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { getGroup, listChannels } from "@/lib/data/groups";
import { listChannelSessions } from "@/lib/data/notes";
import { dayInTimeZone } from "@/lib/rules/time";
import { pickDefaultSession } from "@/lib/rules/session-default";
import { APP_TIME_ZONE } from "@/config/app";

export const metadata: Metadata = { title: "Ajouter mes notes" };

// Les actions de cette page lancent la lecture IA en arrière-plan (after()).
export const maxDuration = 300;

type Params = Promise<{ groupId: string; channelId: string }>;
type Search = Promise<{ seance?: string }>;

export default function AddNotePage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Search;
}) {
  return (
    <main className="max-w-2xl px-4 pt-5 pb-10 lg:px-0 lg:pt-8">
      <Suspense fallback={<PageSkeleton />}>
        <AddNote params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AddNote({ params, searchParams }: { params: Params; searchParams: Search }) {
  const [{ groupId, channelId }, { seance }] = await Promise.all([params, searchParams]);
  await requireReadyProfile(`/g/${groupId}/${channelId}/ajouter`);
  const [group, channels] = await Promise.all([getGroup(groupId), listChannels(groupId)]);
  const channel = channels.find((item) => item.id === channelId);
  if (!group || !channel) notFound();
  const sessions = await listChannelSessions(channelId);
  const today = dayInTimeZone(new Date(), APP_TIME_ZONE);
  const preselected = pickDefaultSession(sessions, today, seance);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link
          href={`/g/${groupId}/${channelId}`}
          className="text-muted -ml-1 inline-flex min-h-11 items-center gap-1 text-sm"
        >
          <IconChevronLeft size={18} />
          {channel.name}
        </Link>
        <h1 className="text-[22px] font-semibold tracking-tight">Ajouter mes notes</h1>
      </div>
      <AddNoteForm
        groupId={groupId}
        channelId={channelId}
        sessions={sessions.map((session) => ({
          id: session.id,
          title: session.title,
          date: session.date,
        }))}
        defaultSessionId={preselected.sessionId}
        suggestSession={!preselected.chosenByStudent}
        today={today}
      />
    </div>
  );
}
