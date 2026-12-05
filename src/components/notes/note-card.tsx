import Link from "next/link";
import { LinkPendingDot } from "@/components/link-pending";
import type { NoteCard as NoteCardData } from "@/lib/data/notes";
import { Avatar, Badge } from "@/components/ui";
import { IconCamera, IconFile, IconText } from "@/components/icons";
import { ThanksButton } from "./thanks-button";

const SOURCE = {
  photo: { label: "Photo", Icon: IconCamera },
  pdf: { label: "PDF", Icon: IconFile },
  text: { label: "Texte", Icon: IconText },
} as const;

const KIND_LABELS = {
  cours: "Cours",
  exercice: "Exercice",
  brouillon: "Brouillon",
  autre: null,
} as const;

/** Type de fiche déterminé par l'IA (rien si inconnu ou « autre »). */
export function NoteKind({ kind }: { kind: NoteCardData["contentKind"] }) {
  const label = kind ? KIND_LABELS[kind] : null;
  return label ? <Badge>{label}</Badge> : null;
}

export function NoteStatus({ status }: { status: NoteCardData["status"] }) {
  switch (status) {
    case "pending":
      return <Badge>En cours de lecture…</Badge>;
    case "ready":
      return <Badge tone="focus">Prête</Badge>;
    case "unreadable":
      return <Badge tone="warn">Illisible, reprends la photo</Badge>;
    case "failed":
      return <Badge tone="warn">Lecture échouée</Badge>;
  }
}

export function NoteCard({ note, groupId }: { note: NoteCardData; groupId: string }) {
  const { label, Icon } = SOURCE[note.source];
  return (
    <div className="border-line bg-bg flex items-center gap-3 rounded-md border px-3 py-2">
      <Link
        href={`/g/${groupId}/fiche/${note.id}`}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-3"
      >
        <Avatar name={note.authorName} size={34} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium">
            {note.isTeacherDoc ? "Polycopié du prof" : note.authorName}
            {note.isTeacherDoc ? (
              <span className="text-muted font-normal"> · par {note.authorName}</span>
            ) : null}
          </p>
          <div className="text-muted mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
            <span className="inline-flex items-center gap-1">
              <Icon size={14} />
              {label}
              {note.pageCount > 1 ? ` · ${note.pageCount} pages` : ""}
            </span>
            {note.status !== "ready" ? (
              <NoteStatus status={note.status} />
            ) : (
              <NoteKind kind={note.contentKind} />
            )}
          </div>
        </div>
        <LinkPendingDot />
      </Link>
      <ThanksButton
        noteId={note.id}
        count={note.thanksCount}
        thanked={note.thankedByMe}
        disabled={note.isMine}
      />
    </div>
  );
}
