import "server-only";
import { signAvatarPaths } from "./avatars";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import type { Enums } from "@/lib/supabase/types";

export type MyGroup = {
  id: string;
  name: string;
  role: Enums<"member_role">;
  establishment: string;
};

export const listMyGroups = cache(async (): Promise<MyGroup[]> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("group_members")
    .select("role, joined_at, group:groups(id, name, establishment:establishments(name, city))")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: true });
  return (data ?? []).flatMap((row) =>
    row.group
      ? [
          {
            id: row.group.id,
            name: row.group.name,
            role: row.role,
            establishment: row.group.establishment
              ? `${row.group.establishment.name} · ${row.group.establishment.city}`
              : "",
          },
        ]
      : [],
  );
});

export type GroupDetail = MyGroup & { inviteCode: string; inviteToken: string; isAdmin: boolean };

/** La classe, si l'élève en est membre (sinon null : la RLS la cache). */
export const getGroup = cache(async (groupId: string): Promise<GroupDetail | null> => {
  const user = await requireUser();
  const supabase = await createClient();
  const [{ data: group }, { data: membership }] = await Promise.all([
    supabase
      .from("groups")
      .select("id, name, invite_code, invite_token, establishment:establishments(name, city)")
      .eq("id", groupId)
      .maybeSingle(),
    supabase
      .from("group_members")
      .select("role")
      .eq("group_id", groupId)
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  if (!group || !membership) return null;
  return {
    id: group.id,
    name: group.name,
    role: membership.role,
    isAdmin: membership.role === "admin",
    inviteCode: group.invite_code,
    inviteToken: group.invite_token,
    establishment: group.establishment
      ? `${group.establishment.name} · ${group.establishment.city}`
      : "",
  };
});

/**
 * Une matière. `name` est le nom AFFICHÉ, calculé par la base (« Anglais · Groupe A ») ;
 * `subject` et `section` servent seulement à la modifier (réglages).
 */
export type ChannelSummary = {
  id: string;
  name: string;
  subject: string;
  section: string | null;
  position: number;
  notesCount: number;
};

export const listChannels = cache(async (groupId: string): Promise<ChannelSummary[]> => {
  const supabase = await createClient();
  const [{ data: channels }, { data: sessions }] = await Promise.all([
    supabase
      .from("channels")
      .select("id, name, section, display_name, position")
      .eq("group_id", groupId)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase.from("sessions").select("channel_id, notes(count)").eq("group_id", groupId),
  ]);
  const counts = new Map<string, number>();
  for (const session of sessions ?? []) {
    const count = session.notes[0]?.count ?? 0;
    counts.set(session.channel_id, (counts.get(session.channel_id) ?? 0) + count);
  }
  return (channels ?? []).map((channel) => ({
    id: channel.id,
    // Colonne calculée par la base, jamais vide en pratique.
    name: channel.display_name ?? channel.name,
    subject: channel.name,
    section: channel.section,
    position: channel.position,
    notesCount: counts.get(channel.id) ?? 0,
  }));
});

export type Member = {
  userId: string;
  firstName: string;
  role: Enums<"member_role">;
  joinedAt: string;
  avatarUrl: string | null;
};

export const listMembers = cache(async (groupId: string): Promise<Member[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("group_members")
    .select("user_id, role, joined_at, profile:profiles(first_name, avatar_url)")
    .eq("group_id", groupId)
    .order("joined_at", { ascending: true });
  const rows = data ?? [];
  const avatars = await signAvatarPaths(
    rows.flatMap((row) => (row.profile?.avatar_url ? [row.profile.avatar_url] : [])),
  );
  return rows.map((row) => ({
    userId: row.user_id,
    firstName: row.profile?.first_name ?? "Élève",
    role: row.role,
    joinedAt: row.joined_at,
    avatarUrl: row.profile?.avatar_url ? (avatars.get(row.profile.avatar_url) ?? null) : null,
  }));
});

export type TopContributor = { userId: string; firstName: string; points: number; rank: number };

export const getTopContributors = cache(async (groupId: string): Promise<TopContributor[]> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("top_contributors", { p_group_id: groupId });
  return (data ?? []).map((row) => ({
    userId: row.user_id,
    firstName: row.first_name ?? "Élève",
    points: row.points,
    rank: row.rank,
  }));
});

export const getGroupFocusToday = cache(async (groupId: string): Promise<number> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("group_focus_today", { p_group_id: groupId });
  return data ?? 0;
});
