import "server-only";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { signAvatarPaths } from "./avatars";
import { loadReactions } from "./reactions";
import { NO_REACTIONS, type ReactionSummary } from "@/lib/rules/reactions";

// Chat des matières et état des pastilles : lus par les fonctions SQL (qui
// tiennent les droits : toute la classe lit, seuls ceux qui ont rejoint
// écrivent), puis photos de profil signées en une demande.

/** État d'une matière pour l'élève (chat rejoint, coupé, nouveautés). */
export type ChannelStatus = {
  channelId: string;
  joined: boolean;
  muted: boolean;
  chatMembers: number;
  /** Nouvelle fiche ou nouveau message depuis la dernière visite (chat rejoint, non coupé). */
  hasNew: boolean;
  unreadMessages: number;
};

export async function listChannelStatus(groupId: string): Promise<ChannelStatus[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_channel_status", { p_group_id: groupId });
  if (error) {
    console.error("[chat] état", error.code, error.message);
    return [];
  }
  return (data ?? []).map((row) => ({
    channelId: row.channel_id,
    joined: row.joined,
    muted: row.muted,
    chatMembers: row.chat_members,
    hasNew: row.has_new,
    unreadMessages: row.unread_messages,
  }));
}

export type ChatMessage = {
  id: string;
  body: string;
  createdAt: string;
  authorName: string | null;
  authorAvatarUrl: string | null;
  isMine: boolean;
  canDelete: boolean;
  reactions: ReactionSummary;
};

/** Messages d'un chat, du plus ANCIEN au plus récent (les `limit` derniers avant `before`). */
export async function loadChatMessages(
  channelId: string,
  before: string | null,
  limit: number,
): Promise<ChatMessage[] | null> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_channel_messages", {
    p_channel_id: channelId,
    p_limit: limit,
    ...(before ? { p_before: before } : {}),
  });
  if (error) {
    console.error("[chat] messages", error.code, error.message);
    return null;
  }
  const rows = data ?? [];
  const [avatars, reactions] = await Promise.all([
    signAvatarPaths(rows.flatMap((row) => (row.author_avatar ? [row.author_avatar] : []))),
    loadReactions(
      "message",
      rows.map((row) => row.id),
    ),
  ]);
  return rows
    .map((row) => ({
      id: row.id,
      body: row.body,
      createdAt: row.created_at,
      authorName: row.author_name,
      authorAvatarUrl: row.author_avatar ? (avatars.get(row.author_avatar) ?? null) : null,
      isMine: row.is_mine,
      canDelete: row.can_delete,
      reactions: reactions.get(row.id) ?? NO_REACTIONS,
    }))
    .reverse();
}

export type ChatMember = { firstName: string | null; avatarUrl: string | null; isMe: boolean };

export async function listChatMembers(channelId: string): Promise<ChatMember[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_channel_chat_members", {
    p_channel_id: channelId,
  });
  if (error) {
    console.error("[chat] membres", error.code, error.message);
    return [];
  }
  const rows = data ?? [];
  const avatars = await signAvatarPaths(
    rows.flatMap((row) => (row.avatar_url ? [row.avatar_url] : [])),
  );
  return rows.map((row) => ({
    firstName: row.first_name,
    avatarUrl: row.avatar_url ? (avatars.get(row.avatar_url) ?? null) : null,
    isMe: row.is_me,
  }));
}
