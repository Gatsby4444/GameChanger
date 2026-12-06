import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { UPLOAD } from "@/config/app";
import { signAvatarPaths } from "./avatars";
import { thumbnailPathOf } from "@/lib/rules/files";
import type { Enums } from "@/lib/supabase/types";
import { NO_REACTIONS, type ReactionSummary } from "@/lib/rules/reactions";
import { loadReactions } from "./reactions";

/** Une page photo : miniature (salon, éventail) et grande photo (plein écran). */
export type FichePage = { thumbUrl: string; fullUrl: string };

/** Une fiche telle que l'élève la voit dans le salon (auteur caché si anonyme). */
export type Fiche = {
  id: string;
  sessionId: string;
  source: Enums<"note_source">;
  /** Titre de l'élève, sinon celui de l'IA, sinon null. */
  title: string | null;
  anonymous: boolean;
  isMine: boolean;
  /** Auteur ou admin : peut supprimer la fiche, retirer une page, relancer la lecture. */
  canDelete: boolean;
  /** Toujours null pour une fiche anonyme (la base ne le donne pas). */
  authorName: string | null;
  authorAvatarUrl: string | null;
  pageCount: number;
  pages: FichePage[];
  pdfUrl: string | null;
  text: string | null;
  createdAt: string;
  status: Enums<"transcription_status">;
  contentKind: Enums<"note_content_kind"> | null;
  isTeacherDoc: boolean;
  thanksCount: number;
  thankedByMe: boolean;
  commentCount: number;
  reactions: ReactionSummary;
};

export type SessionWithNotes = {
  id: string;
  channelId: string;
  title: string;
  date: string;
  notes: Fiche[];
};

const SIGNED_URL_SECONDS = 60 * 60;

/**
 * Fiches d'une classe (ou d'une séance) : lues par la fonction SQL qui cache
 * l'auteur des fiches anonymes, puis les adresses signées des photos et des
 * avatars, en UNE demande chacune. Polycopié du prof en premier dans chaque séance.
 */
export async function loadGroupFiches(groupId: string, sessionId?: string): Promise<Fiche[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_group_notes", {
    p_group_id: groupId,
    p_session_id: sessionId,
  });
  if (error) {
    console.error("[notes] liste", error.code, error.message);
    return [];
  }
  const rows = data ?? [];

  const filePaths = rows.flatMap((row) =>
    row.source === "photo"
      ? row.storage_paths.flatMap((path) => [path, thumbnailPathOf(path)])
      : row.storage_paths,
  );
  const avatarPaths = rows.flatMap((row) => (row.author_avatar ? [row.author_avatar] : []));
  const [files, avatars, reactions] = await Promise.all([
    signPaths(supabase, UPLOAD.bucket, filePaths),
    signAvatarPaths(avatarPaths),
    loadReactions(
      "note",
      rows.map((row) => row.id),
    ),
  ]);

  const fiches = rows.map((row): Fiche => {
    const pages =
      row.source === "photo"
        ? row.storage_paths.flatMap((path) => {
            const full = files.get(path);
            if (!full) return [];
            // Fiche déposée avant les miniatures : la grande photo sert de miniature.
            return [{ fullUrl: full, thumbUrl: files.get(thumbnailPathOf(path)) ?? full }];
          })
        : [];
    const pdfPath = row.source === "pdf" ? row.storage_paths[0] : undefined;
    return {
      id: row.id,
      sessionId: row.session_id,
      source: row.source,
      title: row.title?.trim() || row.ai_title?.trim() || null,
      anonymous: row.anonymous,
      isMine: row.is_mine,
      canDelete: row.can_delete,
      authorName: row.author_name,
      authorAvatarUrl: row.author_avatar ? (avatars.get(row.author_avatar) ?? null) : null,
      pageCount: row.page_count,
      pages,
      pdfUrl: pdfPath ? (files.get(pdfPath) ?? null) : null,
      text: row.text_content,
      createdAt: row.created_at,
      status: row.status,
      contentKind: row.content_kind,
      isTeacherDoc: row.is_teacher_doc,
      thanksCount: row.thanks_count,
      thankedByMe: row.thanked_by_me,
      commentCount: row.comment_count,
      reactions: reactions.get(row.id) ?? NO_REACTIONS,
    };
  });
  return [
    ...fiches.filter((fiche) => fiche.isTeacherDoc),
    ...fiches.filter((f) => !f.isTeacherDoc),
  ];
}

async function signPaths(
  supabase: Awaited<ReturnType<typeof createClient>>,
  bucket: string,
  paths: string[],
): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  for (let start = 0; start < paths.length; start += 500) {
    const { data } = await supabase.storage
      .from(bucket)
      .createSignedUrls(paths.slice(start, start + 500), SIGNED_URL_SECONDS);
    for (const item of data ?? []) {
      if (item.path && item.signedUrl && !item.error) urls.set(item.path, item.signedUrl);
    }
  }
  return urls;
}

/**
 * Séances de TOUTE la classe (les plus récentes d'abord), avec leurs fiches et
 * leur salon : la page d'un salon les reçoit toutes, pour passer d'une matière à
 * l'autre sans nouveau chargement.
 */
export const listGroupSessions = cache(async (groupId: string): Promise<SessionWithNotes[]> => {
  await requireUser();
  const supabase = await createClient();
  const [{ data: sessions }, fiches] = await Promise.all([
    supabase
      .from("sessions")
      .select("id, title, session_date, channel_id")
      .eq("group_id", groupId)
      .order("session_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(300),
    loadGroupFiches(groupId),
  ]);
  const bySession = new Map<string, Fiche[]>();
  for (const fiche of fiches) {
    const list = bySession.get(fiche.sessionId) ?? [];
    list.push(fiche);
    bySession.set(fiche.sessionId, list);
  }
  return (sessions ?? []).map((session) => ({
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
  notes: Fiche[];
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
  return {
    isMine: session.created_by === user.id,
    id: session.id,
    title: session.title,
    date: session.session_date,
    channelId: session.channel_id,
    groupId: session.group_id,
    notes: await loadGroupFiches(session.group_id, session.id),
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
