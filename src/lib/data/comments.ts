import "server-only";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import type { CommentData } from "@/lib/rules/comments";
import type { Enums } from "@/lib/supabase/types";
import { signAvatarPaths } from "./avatars";
import { loadReactions } from "./reactions";
import { NO_REACTIONS } from "@/lib/rules/reactions";

// Commentaires d'une fiche et Activité de l'élève : lus par les fonctions SQL
// (qui tiennent les droits et l'anonymat), puis photos de profil signées en UNE
// demande. Aucune décision d'affichage ici.

export async function loadNoteComments(noteId: string): Promise<CommentData[] | null> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_note_comments", { p_note_id: noteId });
  if (error) {
    console.error("[comments] liste", error.code, error.message);
    return null;
  }
  const rows = data ?? [];
  const [avatars, reactions] = await Promise.all([
    signAvatarPaths(rows.flatMap((row) => (row.author_avatar ? [row.author_avatar] : []))),
    loadReactions(
      "comment",
      rows.map((row) => row.id),
    ),
  ]);
  return rows.map((row) => ({
    id: row.id,
    parentId: row.parent_id,
    body: row.body,
    createdAt: row.created_at,
    authorName: row.author_name,
    authorAvatarUrl: row.author_avatar ? (avatars.get(row.author_avatar) ?? null) : null,
    authorAnonymous: row.author_anonymous,
    isNoteAuthor: row.is_note_author,
    isMine: row.is_mine,
    canDelete: row.can_delete,
    replyToName: row.reply_to_name,
    replyToAnonymous: row.reply_to_anonymous,
    helpedMe: row.helped_me,
    reactions: reactions.get(row.id) ?? NO_REACTIONS,
  }));
}

/** Une ligne d'Activité : ce qui concerne l'élève (commentaire sur sa fiche, réponse). */
export type ActivityEntry = {
  id: string;
  kind: Enums<"activity_kind">;
  createdAt: string;
  isRead: boolean;
  actorName: string | null;
  actorAvatarUrl: string | null;
  actorAnonymous: boolean;
  excerpt: string;
  noteId: string;
  noteTitle: string | null;
  sessionTitle: string;
  channelId: string;
  channelName: string;
  groupId: string;
};

export async function listMyActivity(limit = 30): Promise<ActivityEntry[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_my_activity", { p_limit: limit });
  if (error) {
    console.error("[activity] liste", error.code, error.message);
    return [];
  }
  const rows = data ?? [];
  const avatars = await signAvatarPaths(
    rows.flatMap((row) => (row.actor_avatar ? [row.actor_avatar] : [])),
  );
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    createdAt: row.created_at,
    isRead: row.is_read,
    actorName: row.actor_name,
    actorAvatarUrl: row.actor_avatar ? (avatars.get(row.actor_avatar) ?? null) : null,
    actorAnonymous: row.actor_anonymous,
    excerpt: row.excerpt,
    noteId: row.note_id,
    noteTitle: row.note_title,
    sessionTitle: row.session_title,
    channelId: row.channel_id,
    channelName: row.channel_name,
    groupId: row.group_id,
  }));
}

export async function countUnreadActivity(): Promise<number> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("count_unread_activity");
  if (error) {
    console.error("[activity] compte", error.code, error.message);
    return 0;
  }
  return data ?? 0;
}
