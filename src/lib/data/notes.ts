import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { UPLOAD } from "@/config/app";
import type { Enums } from "@/lib/supabase/types";

export type NoteCard = {
  id: string;
  sessionId: string;
  authorId: string;
  authorName: string;
  source: Enums<"note_source">;
  isTeacherDoc: boolean;
  pageCount: number;
  createdAt: string;
  status: Enums<"transcription_status">;
  /** Type déterminé par l'IA (cours, exercice, brouillon, autre), null si inconnu. */
  contentKind: Enums<"note_content_kind"> | null;
  thanksCount: number;
  thankedByMe: boolean;
  isMine: boolean;
};

export type SessionWithNotes = {
  id: string;
  channelId: string;
  title: string;
  date: string;
  notes: NoteCard[];
};

const NOTE_FIELDS =
  "id, session_id, author_id, source, page_count, created_at, author:profiles!notes_author_id_fkey(first_name), transcription:note_transcriptions(status, content_kind, is_teacher_doc), note_thanks(user_id)" as const;

type NoteRow = {
  id: string;
  session_id: string;
  author_id: string;
  source: Enums<"note_source">;
  page_count: number;
  created_at: string;
  author: { first_name: string | null } | null;
  transcription: {
    status: Enums<"transcription_status">;
    content_kind: Enums<"note_content_kind"> | null;
    is_teacher_doc: boolean;
  } | null;
  note_thanks: { user_id: string }[];
};

function toCard(row: NoteRow, userId: string): NoteCard {
  return {
    id: row.id,
    sessionId: row.session_id,
    authorId: row.author_id,
    authorName: row.author?.first_name ?? "Élève",
    source: row.source,
    // Reconnu par l'IA à la lecture (provenance IA, rangé avec la transcription).
    isTeacherDoc: row.transcription?.is_teacher_doc ?? false,
    pageCount: row.page_count,
    createdAt: row.created_at,
    status: row.transcription?.status ?? "pending",
    contentKind: row.transcription?.content_kind ?? null,
    thanksCount: row.note_thanks.length,
    thankedByMe: row.note_thanks.some((thanks) => thanks.user_id === userId),
    isMine: row.author_id === userId,
  };
}

/**
 * Séances de TOUTE la classe (les plus récentes d'abord), avec leurs fiches et
 * leur salon : la page d'un salon les reçoit toutes, pour passer d'une matière à
 * l'autre sans nouveau chargement.
 */
export const listGroupSessions = cache(async (groupId: string): Promise<SessionWithNotes[]> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: sessions } = await supabase
    .from("sessions")
    .select("id, title, session_date, channel_id")
    .eq("group_id", groupId)
    .order("session_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(300);
  if (!sessions || sessions.length === 0) return [];
  const { data: notes } = await supabase
    .from("notes")
    .select(NOTE_FIELDS)
    .in(
      "session_id",
      sessions.map((session) => session.id),
    )
    .order("created_at", { ascending: true });
  const bySession = new Map<string, NoteCard[]>();
  for (const row of (notes ?? []) as NoteRow[]) {
    const list = bySession.get(row.session_id) ?? [];
    list.push(toCard(row, user.id));
    bySession.set(row.session_id, list);
  }
  return sessions.map((session) => ({
    id: session.id,
    channelId: session.channel_id,
    title: session.title,
    date: session.session_date,
    notes: bySession.get(session.id) ?? [],
  }));
});

export type SessionDetail = {
  /** Vrai si l'élève connecté a créé la séance (il peut la renommer). */
  isMine: boolean;
  id: string;
  title: string;
  date: string;
  channelId: string;
  groupId: string;
  notes: NoteCard[];
};

export const getSessionDetail = cache(async (sessionId: string): Promise<SessionDetail | null> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: session } = await supabase
    .from("sessions")
    .select("id, title, session_date, channel_id, group_id, created_by")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session) return null;
  const { data: notes } = await supabase
    .from("notes")
    .select(NOTE_FIELDS)
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true });
  const cards = ((notes ?? []) as NoteRow[]).map((row) => toCard(row, user.id));
  return {
    isMine: session.created_by === user.id,
    id: session.id,
    title: session.title,
    date: session.session_date,
    channelId: session.channel_id,
    groupId: session.group_id,
    // Polycopié du prof en premier, puis par ordre de dépôt.
    notes: [
      ...cards.filter((note) => note.isTeacherDoc),
      ...cards.filter((note) => !note.isTeacherDoc),
    ],
  };
});

export type NoteDetail = NoteCard & {
  groupId: string;
  sessionTitle: string;
  sessionDate: string;
  channelId: string;
  textContent: string | null;
  /** Précisions de l'auteur pour l'IA. */
  studentContext: string | null;
  transcription: string | null;
  files: { url: string; isPdf: boolean }[];
};

export const getNoteDetail = cache(async (noteId: string): Promise<NoteDetail | null> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("notes")
    .select(
      `${NOTE_FIELDS}, group_id, text_content, student_context, storage_paths, session:sessions(title, session_date, channel_id)`,
    )
    .eq("id", noteId)
    .maybeSingle();
  if (!row || !row.session) return null;
  const [{ data: transcription }, signed] = await Promise.all([
    supabase.from("note_transcriptions").select("content_md").eq("note_id", noteId).maybeSingle(),
    row.storage_paths.length > 0
      ? supabase.storage.from(UPLOAD.bucket).createSignedUrls(row.storage_paths, 60 * 60)
      : Promise.resolve({ data: [] as { signedUrl: string; path: string | null }[] }),
  ]);
  const files = (signed.data ?? []).flatMap((file) =>
    file.signedUrl ? [{ url: file.signedUrl, isPdf: (file.path ?? "").endsWith(".pdf") }] : [],
  );
  return {
    ...toCard(row as unknown as NoteRow, user.id),
    groupId: row.group_id,
    sessionTitle: row.session.title,
    sessionDate: row.session.session_date,
    channelId: row.session.channel_id,
    textContent: row.text_content,
    studentContext: row.student_context,
    transcription: transcription?.content_md ?? null,
    files,
  };
});

export type SessionOption = { id: string; title: string; date: string };

/** Séances d'un salon, sans leurs fiches (choix d'une séance, fusion). */
export const listChannelSessionOptions = cache(
  async (channelId: string): Promise<SessionOption[]> => {
    await requireUser();
    const supabase = await createClient();
    const { data } = await supabase
      .from("sessions")
      .select("id, title, session_date")
      .eq("channel_id", channelId)
      .order("session_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(60);
    return (data ?? []).map((session) => ({
      id: session.id,
      title: session.title,
      date: session.session_date,
    }));
  },
);
