import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { signAvatarPaths } from "./avatars";

// Amis, « en focus maintenant » et fil « Du nouveau » (page d'accueil). Tout passe
// par des fonctions SQL : elles appliquent « Qui me voit », les blocages et
// l'anonymat ; les photos ne sont signées que si la base le permet.

export type FriendRelation = "me" | "friend" | "pending_out" | "pending_in" | "none" | "blocked";

export type FriendEntry = {
  userId: string;
  firstName: string;
  handle: string | null;
  avatarUrl: string | null;
  status: "friend" | "incoming" | "outgoing";
};

export const listMyFriends = cache(async (): Promise<FriendEntry[]> => {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_my_friends");
  if (error) {
    console.error("[social] amis", error.code, error.message);
    return [];
  }
  const rows = data ?? [];
  const avatars = await signAvatarPaths(
    rows.flatMap((row) => (row.avatar_path ? [row.avatar_path] : [])),
  );
  return rows.map((row) => ({
    userId: row.user_id,
    firstName: row.first_name ?? "Élève",
    handle: row.handle,
    avatarUrl: row.avatar_path ? (avatars.get(row.avatar_path) ?? null) : null,
    status: row.status as FriendEntry["status"],
  }));
});

export type FoundProfile = {
  userId: string;
  firstName: string;
  handle: string;
  avatarUrl: string | null;
  relation: FriendRelation;
};

/** Un élève trouvé par son identifiant EXACT, ou null. */
export async function findProfileByHandle(handle: string): Promise<FoundProfile | null> {
  await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.rpc("find_profile_by_handle", { p_handle: handle });
  const row = data?.[0];
  if (!row) return null;
  const avatars = await signAvatarPaths(row.avatar_path ? [row.avatar_path] : []);
  return {
    userId: row.user_id,
    firstName: row.first_name ?? "Élève",
    handle: row.handle ?? handle,
    avatarUrl: row.avatar_path ? (avatars.get(row.avatar_path) ?? null) : null,
    relation: row.relation as FriendRelation,
  };
}

export type PersonInFocus = {
  userId: string;
  firstName: string;
  avatarUrl: string | null;
  startedAt: string;
  channelName: string | null;
  /** null quand ce n'est pas une de mes classes (un ami d'ailleurs). */
  groupName: string | null;
  isFriend: boolean;
};

export async function listPeopleInFocus(): Promise<PersonInFocus[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_people_in_focus");
  if (error) {
    console.error("[social] focus", error.code, error.message);
    return [];
  }
  const rows = data ?? [];
  const avatars = await signAvatarPaths(
    rows.flatMap((row) => (row.avatar_path ? [row.avatar_path] : [])),
  );
  return rows.map((row) => ({
    userId: row.user_id,
    firstName: row.first_name ?? "Élève",
    avatarUrl: row.avatar_path ? (avatars.get(row.avatar_path) ?? null) : null,
    startedAt: row.started_at,
    channelName: row.channel_name,
    groupName: row.group_name,
    isFriend: row.is_friend,
  }));
}

export type PersonOnline = {
  userId: string;
  firstName: string;
  avatarUrl: string | null;
  inFocus: boolean;
  isFriend: boolean;
};

/** Camarades et amis qui ont l'app ouverte (selon leur « Qui me voit »). */
export async function listPeopleOnline(): Promise<PersonOnline[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_people_online");
  if (error) {
    console.error("[social] connectés", error.code, error.message);
    return [];
  }
  const rows = data ?? [];
  const avatars = await signAvatarPaths(
    rows.flatMap((row) => (row.avatar_path ? [row.avatar_path] : [])),
  );
  return rows.map((row) => ({
    userId: row.user_id,
    firstName: row.first_name ?? "Élève",
    avatarUrl: row.avatar_path ? (avatars.get(row.avatar_path) ?? null) : null,
    inFocus: row.in_focus,
    isFriend: row.is_friend,
  }));
}

export type ActivityItem = {
  kind: "note" | "course" | "question";
  createdAt: string;
  /** null : fiche ou question anonyme, ou cours IA. */
  actorName: string | null;
  actorAvatarUrl: string | null;
  title: string | null;
  sessionId: string;
  sessionTitle: string;
  channelId: string;
  channelName: string;
  groupId: string;
  groupName: string;
};

export async function listClassActivity(limit = 30): Promise<ActivityItem[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_class_activity", { p_limit: limit });
  if (error) {
    console.error("[social] fil", error.code, error.message);
    return [];
  }
  const rows = data ?? [];
  const avatars = await signAvatarPaths(
    rows.flatMap((row) => (row.actor_avatar ? [row.actor_avatar] : [])),
  );
  return rows.map((row) => ({
    kind: row.kind as ActivityItem["kind"],
    createdAt: row.created_at,
    actorName: row.actor_name,
    actorAvatarUrl: row.actor_avatar ? (avatars.get(row.actor_avatar) ?? null) : null,
    title: row.title,
    sessionId: row.session_id,
    sessionTitle: row.session_title,
    channelId: row.channel_id,
    channelName: row.channel_name,
    groupId: row.group_id,
    groupName: row.group_name,
  }));
}
