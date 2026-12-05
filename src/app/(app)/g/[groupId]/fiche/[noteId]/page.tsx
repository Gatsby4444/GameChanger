import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { Markdown } from "@/components/markdown";
import { NoteKind, NoteStatus } from "@/components/notes/note-card";
import { NoteMenu, NoteRetry } from "@/components/notes/note-actions";
import { RemovePageButton } from "@/components/notes/remove-page-button";
import { ThanksButton } from "@/components/notes/thanks-button";
import { Card, PageSkeleton } from "@/components/ui";
import { IconChevronLeft, IconFile } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { getGroup } from "@/lib/data/groups";
import { getNoteDetail } from "@/lib/data/notes";
import { formatSessionDate } from "@/lib/rules/time";

export const metadata: Metadata = { title: "Fiche" };

// « Relancer la lecture » s'exécute en arrière-plan (after()).
export const maxDuration = 300;

type Params = Promise<{ groupId: string; noteId: string }>;

export default function NotePage({ params }: { params: Params }) {
  return (
    <main className="max-w-3xl px-4 pt-5 pb-10 lg:px-0 lg:pt-8">
      <Suspense fallback={<PageSkeleton />}>
        <Note params={params} />
      </Suspense>
    </main>
  );
}

async function Note({ params }: { params: Params }) {
  const { groupId, noteId } = await params;
  await requireReadyProfile(`/g/${groupId}/fiche/${noteId}`);
  const [group, note] = await Promise.all([getGroup(groupId), getNoteDetail(noteId)]);
  if (!group || !note || note.groupId !== groupId) notFound();
  const canEdit = note.isMine || group.isAdmin;
  const sessionHref = `/g/${groupId}/${note.channelId}/s/${note.sessionId}`;

  return (
    <div className="flex flex-col gap-5">
      <AutoRefresh active={note.status === "pending"} />
      <div>
        <Link
          href={sessionHref}
          className="text-muted -ml-1 inline-flex min-h-11 items-center gap-1 text-sm"
        >
          <IconChevronLeft size={18} />
          {note.sessionTitle} · {formatSessionDate(note.sessionDate)}
        </Link>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-[22px] leading-tight font-semibold tracking-tight">
            {note.isTeacherDoc ? "Polycopié du prof" : `Fiche de ${note.authorName}`}
          </h1>
          <div className="flex shrink-0 items-center gap-1">
            <ThanksButton
              noteId={note.id}
              count={note.thanksCount}
              thanked={note.thankedByMe}
              disabled={note.isMine}
            />
            {canEdit ? <NoteMenu noteId={note.id} backHref={sessionHref} /> : null}
          </div>
        </div>
        <div className="text-muted mt-1 flex flex-wrap items-center gap-2 text-sm">
          {note.isTeacherDoc ? <span>Déposé par {note.authorName}</span> : null}
          {note.status === "ready" ? (
            <NoteKind kind={note.contentKind} />
          ) : (
            <NoteStatus status={note.status} />
          )}
        </div>
      </div>

      {note.studentContext ? (
        <p className="bg-surface text-muted rounded-md px-3.5 py-2.5 text-sm">
          <span className="text-ink font-medium">Précisions de {note.authorName} : </span>
          {note.studentContext}
        </p>
      ) : null}

      {note.files.length > 0 ? (
        <div className="flex [scrollbar-width:thin] gap-3 overflow-x-auto pb-2">
          {note.files.map((file, index) =>
            file.isPdf ? (
              <a
                key={file.url}
                href={file.url}
                target="_blank"
                rel="noreferrer"
                className="border-line flex min-h-12 items-center gap-2 rounded-md border px-4 text-[15px]"
              >
                <IconFile size={18} />
                Ouvrir le PDF
              </a>
            ) : (
              <div key={file.url} className="flex shrink-0 flex-col gap-1">
                <a href={file.url} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire du stockage privé */}
                  <img
                    src={file.url}
                    alt={`Page ${index + 1}`}
                    className="border-line h-72 w-auto rounded-md border object-contain sm:h-96"
                    loading="lazy"
                  />
                </a>
                {canEdit && note.files.length > 1 ? (
                  <RemovePageButton noteId={note.id} page={index + 1} />
                ) : null}
              </div>
            ),
          )}
        </div>
      ) : null}

      {note.transcription && note.source === "text" ? (
        <Card className="p-4">
          <Markdown>{note.transcription}</Markdown>
        </Card>
      ) : note.transcription ? (
        // La photo fait foi ; le texte lu par l'IA sert surtout au cours et au chat.
        <details className="group border-line rounded-lg border">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-[15px] font-medium">
            Voir le texte lu par l&apos;IA
            <span className="text-subtle text-sm group-open:hidden">Afficher</span>
            <span className="text-subtle hidden text-sm group-open:inline">Masquer</span>
          </summary>
          <div className="border-line border-t p-4">
            <Markdown>{note.transcription}</Markdown>
          </div>
        </details>
      ) : note.status === "pending" ? (
        <p className="text-muted text-sm">
          L&apos;IA lit cette fiche… la transcription apparaîtra ici.
        </p>
      ) : (
        <p className="text-muted text-sm">
          L&apos;IA n&apos;a pas réussi à lire cette fiche. Une photo plus nette, bien éclairée et à
          plat aide beaucoup.
        </p>
      )}

      {note.source !== "text" && (note.status === "failed" || note.status === "unreadable") ? (
        <NoteRetry noteId={note.id} />
      ) : null}
    </div>
  );
}
