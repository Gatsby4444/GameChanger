import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { AutoRefresh } from "@/components/auto-refresh";
import { CourseView } from "@/components/course/course-view";
import { QuestionsPanel } from "@/components/course/questions-panel";
import { SessionTabs } from "@/components/course/session-tabs";
import { NoteCard } from "@/components/notes/note-card";
import { EmptyState, LinkButton, PageSkeleton } from "@/components/ui";
import { IconChevronLeft, IconPlus } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { getGroup, listChannels } from "@/lib/data/groups";
import { getSessionDetail, listChannelSessionOptions } from "@/lib/data/notes";
import { SessionAdmin } from "@/components/course/session-admin";
import { getCourseProgress, getLatestCourse } from "@/lib/data/course";
import { getQuestionsLeft, listSessionThreads } from "@/lib/data/threads";
import { catchUpSession } from "@/lib/ai/jobs";
import { formatSessionDate } from "@/lib/rules/time";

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
  const addHref = `/g/${groupId}/${channelId}/ajouter?seance=${sessionId}`;

  return (
    <div className="flex flex-col gap-4">
      <AutoRefresh active={progress.pendingCount > 0 || generating} />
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
        <LinkButton href={addHref} variant="secondary" size="sm" className="mt-11 shrink-0">
          <IconPlus size={16} />
          Mes notes
        </LinkButton>
      </div>

      {group.isAdmin || session.isMine ? (
        <div className="mt-1 -ml-3">
          <SessionAdmin
            sessionId={sessionId}
            title={session.title}
            date={session.date}
            channelHref={`/g/${groupId}/${channelId}`}
            sessionHrefBase={`/g/${groupId}/${channelId}/s/`}
            otherSessions={sessionOptions.filter((option) => option.id !== sessionId)}
            isAdmin={group.isAdmin}
          />
        </div>
      ) : null}

      <SessionTabs
        notesCount={session.notes.length}
        course={
          <CourseView
            course={course}
            progress={progress}
            notes={session.notes}
            sessionDate={session.date}
            sessionId={sessionId}
            addHref={addHref}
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
        chat={
          <QuestionsPanel
            sessionId={sessionId}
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
