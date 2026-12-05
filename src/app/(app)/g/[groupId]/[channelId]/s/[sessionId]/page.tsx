import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { AutoRefresh } from "@/components/auto-refresh";
import { CourseView } from "@/components/course/course-view";
import { SessionQuestions } from "@/components/course/questions-view";
import { SessionTabs } from "@/components/course/session-tabs";
import { NoteCard } from "@/components/notes/note-card";
import { AddNoteFlow, AddNoteTrigger } from "@/components/notes/add-note-flow";
import { EmptyState, PageSkeleton } from "@/components/ui";
import { IconChevronLeft, IconPlus } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { getGroup, listChannels } from "@/lib/data/groups";
import { getSessionDetail, listChannelSessionOptions } from "@/lib/data/notes";
import { SessionAdmin } from "@/components/course/session-admin";
import { getCourseProgress, getLatestCourse } from "@/lib/data/course";
import { getQuestionsLeft, listSessionThreads } from "@/lib/data/threads";
import { catchUpSession } from "@/lib/ai/jobs";
import { dayInTimeZone, formatSessionDate } from "@/lib/rules/time";
import { APP_TIME_ZONE } from "@/config/app";

// La visite d'une séance peut relancer une lecture ou une génération en retard (after()).
export const maxDuration = 300;

type Params = Promise<{ groupId: string; channelId: string; sessionId: string }>;

export default function SessionPage({ params }: { params: Params }) {
  return (
    <main className="px-4 pt-5 pb-10 lg:px-0 lg:pt-8">
      <Suspense fallback={<PageSkeleton />}>
        <Session params={params} />
      </Suspense>
    </main>
  );
}

async function Session({ params }: { params: Params }) {
  const { groupId, channelId, sessionId } = await params;
  await requireReadyProfile(`/g/${groupId}/${channelId}/s/${sessionId}`);
  const [group, channels, session] = await Promise.all([
    getGroup(groupId),
    listChannels(groupId),
    getSessionDetail(sessionId),
  ]);
  const channel = channels.find((item) => item.id === channelId);
  if (!group || !channel || !session || session.channelId !== channelId) notFound();

  const [progress, course, threads, questionsLeft, sessionOptions] = await Promise.all([
    getCourseProgress(sessionId),
    getLatestCourse(sessionId),
    listSessionThreads(sessionId),
    getQuestionsLeft(),
    listChannelSessionOptions(channelId),
  ]);

  // Rattrapage au mieux : lectures bloquées, cours en retard (les verrous en base décident).
  // Seuil atteint : la base dit elle-même s'il faut une nouvelle version (fiches
  // nouvelles et 10 min écoulées), sinon l'appel ne fait rien.
  const behind =
    progress.pendingCount > 0 ||
    session.notes.some((note) => note.status === "failed") ||
    progress.missing === 0;
  if (behind) after(() => catchUpSession(sessionId));

  const generating = progress.missing === 0 && course === null && !progress.generationFailed;

  return (
    <div className="flex flex-col gap-4">
      <AutoRefresh active={progress.pendingCount > 0 || generating} />
      <AddNoteFlow
        groupId={groupId}
        channelId={channelId}
        channelName={channel.name}
        sessions={sessionOptions}
        defaultSessionId={sessionId}
        suggestSession={false}
        today={dayInTimeZone(new Date(), APP_TIME_ZONE)}
        currentSessionId={sessionId}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/g/${groupId}/${channelId}`}
            className="text-muted -ml-1 inline-flex min-h-11 items-center gap-1 text-sm"
          >
            <IconChevronLeft size={18} />
            {channel.name}
          </Link>
          <p className="text-muted text-[13px]">{formatSessionDate(session.date)}</p>
          <h1 className="text-[22px] leading-tight font-semibold tracking-tight break-words">
            {session.title}
          </h1>
        </div>
        <div className="mt-11 flex shrink-0 items-center gap-1">
          <AddNoteTrigger variant="secondary" size="sm">
            <IconPlus size={16} />
            Mes notes
          </AddNoteTrigger>
          {group.isAdmin || session.isMine ? (
            <SessionAdmin
              sessionId={sessionId}
              title={session.title}
              date={session.date}
              channelHref={`/g/${groupId}/${channelId}`}
              sessionHrefBase={`/g/${groupId}/${channelId}/s/`}
              otherSessions={sessionOptions.filter((option) => option.id !== sessionId)}
              isAdmin={group.isAdmin}
            />
          ) : null}
        </div>
      </div>

      <SessionTabs
        notesCount={session.notes.length}
        course={
          <CourseView
            course={course}
            progress={progress}
            notes={session.notes}
            sessionDate={session.date}
            sessionId={sessionId}
            isAdmin={group.isAdmin}
          />
        }
        notes={
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold">Fiches de la séance</h2>
            {session.notes.length === 0 ? (
              <EmptyState title="Pas encore de fiche">
                Sois le premier à déposer tes notes.
              </EmptyState>
            ) : (
              session.notes.map((note) => <NoteCard key={note.id} note={note} groupId={groupId} />)
            )}
          </section>
        }
        questionsCount={threads.length}
        questions={
          <SessionQuestions
            sessionId={sessionId}
            sessionTitle={session.title}
            initialThreads={threads}
            initialQuestionsLeft={questionsLeft}
            available={progress.readyCount > 0}
            isAdmin={group.isAdmin}
          />
        }
      />
    </div>
  );
}
