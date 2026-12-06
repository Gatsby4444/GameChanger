"use server";

import { after } from "next/server";
import { z } from "zod";
import { MemberRoleInput, RowId, SectionInput } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { fail, fromDatabaseError, ok, type ActionResult } from "@/lib/errors";
import { removeNoteFiles } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { AVATAR_BUCKET } from "@/config/app";
import { maybeGenerateCourse } from "@/lib/ai/course";
import { transcribeNote } from "@/lib/ai/transcribe";
import { invalidateAfterWrite } from "./_shared";

// Actions d'administration d'une classe. Le droit (admin, auteur) est toujours
// vérifié par la base (RLS et fonctions SQL) : ces actions ne font que relayer.

const Name = z.string().trim().min(1);

export async function renameGroupAction(groupId: string, name: string): Promise<ActionResult> {
  await requireUser();
  const parsed = z.object({ groupId: RowId, name: Name.max(80) }).safeParse({ groupId, name });
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("groups")
    .update({ name: parsed.data.name })
    .eq("id", groupId)
    .select("id");
  if (error) return fail(fromDatabaseError(error, "rename_group"));
  if (!data?.length) return fail("not_group_admin");
  invalidateAfterWrite();
  return ok(undefined);
}

export async function setMemberRoleAction(
  groupId: string,
  userId: string,
  role: "admin" | "member",
): Promise<ActionResult> {
  await requireUser();
  const parsed = z
    .object({ groupId: RowId, userId: RowId, role: MemberRoleInput })
    .safeParse({ groupId, userId, role });
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_member_role", {
    p_group_id: groupId,
    p_user_id: userId,
    p_role: role,
  });
  if (error) return fail(fromDatabaseError(error, "set_member_role"));
  invalidateAfterWrite();
  return ok(undefined);
}

/** Admin : renomme une matière et change son groupe (A à Z, ou aucun). */
export async function renameChannelAction(
  channelId: string,
  name: string,
  section: string | null,
): Promise<ActionResult> {
  await requireUser();
  const parsed = z
    .object({ channelId: RowId, name: Name.max(40), section: SectionInput })
    .safeParse({ channelId, name, section });
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("channels")
    .update({ name: parsed.data.name, section: parsed.data.section })
    .eq("id", channelId)
    .select("id");
  if (error) return fail(fromDatabaseError(error, "rename_channel", "channel_exists"));
  if (!data?.length) return fail("not_group_admin");
  invalidateAfterWrite();
  return ok(undefined);
}

/** Monte ou descend un salon d'un cran (échange de place avec son voisin). */
export async function moveChannelAction(
  groupId: string,
  channelId: string,
  direction: "up" | "down",
): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(groupId).success || !RowId.safeParse(channelId).success)
    return fail("invalid_input");
  const supabase = await createClient();
  const { data: channels } = await supabase
    .from("channels")
    .select("id, position")
    .eq("group_id", groupId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });
  const list = channels ?? [];
  const index = list.findIndex((channel) => channel.id === channelId);
  const neighbour = index + (direction === "up" ? -1 : 1);
  if (index < 0 || neighbour < 0 || neighbour >= list.length) return ok(undefined);
  // Positions réécrites dans l'ordre affiché (0, 1, 2…) avec l'échange appliqué.
  const ordered = list.map((channel) => channel.id);
  [ordered[index], ordered[neighbour]] = [ordered[neighbour] as string, ordered[index] as string];
  for (const [position, id] of ordered.entries()) {
    const { data, error } = await supabase
      .from("channels")
      .update({ position })
      .eq("id", id)
      .select("id");
    if (error) return fail(fromDatabaseError(error, "move_channel"));
    if (!data?.length) return fail("not_group_admin");
  }
  invalidateAfterWrite();
  return ok(undefined);
}

/** Fichiers des fiches visibles par l'élève sous un salon ou une séance. */
async function notePaths(filter: { channelId: string } | { sessionId: string }): Promise<string[]> {
  const supabase = await createClient();
  const query =
    "sessionId" in filter
      ? supabase.from("notes").select("storage_paths").eq("session_id", filter.sessionId)
      : supabase
          .from("notes")
          .select("storage_paths, session:sessions!inner(channel_id)")
          .eq("session.channel_id", filter.channelId);
  const { data } = await query;
  return (data ?? []).flatMap((note) => note.storage_paths);
}

export async function deleteChannelAction(channelId: string): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(channelId).success) return fail("invalid_input");
  const paths = await notePaths({ channelId });
  const supabase = await createClient();
  const { data, error } = await supabase.from("channels").delete().eq("id", channelId).select("id");
  if (error) return fail(fromDatabaseError(error, "delete_channel"));
  if (!data?.length) return fail("not_group_admin");
  await removeNoteFiles(paths);
  invalidateAfterWrite();
  return ok(undefined);
}

export async function updateSessionAction(
  sessionId: string,
  title: string,
  date: string,
): Promise<ActionResult> {
  await requireUser();
  const parsed = z
    .object({ sessionId: RowId, title: Name.max(120), date: z.iso.date() })
    .safeParse({ sessionId, title, date });
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sessions")
    .update({ title: parsed.data.title, session_date: parsed.data.date })
    .eq("id", sessionId)
    .select("id");
  if (error) return fail(fromDatabaseError(error, "update_session"));
  if (!data?.length) return fail("not_group_admin");
  invalidateAfterWrite();
  return ok(undefined);
}

export async function mergeSessionsAction(
  sourceId: string,
  targetId: string,
): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(sourceId).success || !RowId.safeParse(targetId).success)
    return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("merge_sessions", {
    p_source: sourceId,
    p_target: targetId,
  });
  if (error) return fail(fromDatabaseError(error, "merge_sessions"));
  // Les fiches réunies donnent un nouveau cours.
  after(async () => {
    await maybeGenerateCourse(targetId, { force: true });
  });
  invalidateAfterWrite();
  return ok(undefined);
}

export async function deleteSessionAction(sessionId: string): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(sessionId).success) return fail("invalid_input");
  const paths = await notePaths({ sessionId });
  const supabase = await createClient();
  const { data, error } = await supabase.from("sessions").delete().eq("id", sessionId).select("id");
  if (error) return fail(fromDatabaseError(error, "delete_session"));
  if (!data?.length) return fail("not_group_admin");
  await removeNoteFiles(paths);
  invalidateAfterWrite();
  return ok(undefined);
}

/** Retire une page d'une fiche (auteur ou admin), puis la fiche est relue. */
export async function removeNotePageAction(noteId: string, page: number): Promise<ActionResult> {
  await requireUser();
  const parsed = z
    .object({ noteId: RowId, page: z.number().int().min(1).max(20) })
    .safeParse({ noteId, page });
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { data: path, error } = await supabase.rpc("remove_note_page", {
    p_note_id: noteId,
    p_page: page,
  });
  if (error || !path) return fail(fromDatabaseError(error, "remove_note_page"));
  await removeNoteFiles([path]);
  const { data: note } = await supabase
    .from("notes")
    .select("session_id")
    .eq("id", noteId)
    .maybeSingle();
  after(async () => {
    await transcribeNote(noteId);
    if (note) await maybeGenerateCourse(note.session_id, { force: false });
  });
  invalidateAfterWrite();
  return ok(undefined);
}

/** Un admin retire la photo de profil d'un membre de sa classe (la base vérifie). */
export async function removeMemberAvatarAction(
  groupId: string,
  userId: string,
): Promise<ActionResult> {
  await requireUser();
  const parsed = z.object({ groupId: RowId, userId: RowId }).safeParse({ groupId, userId });
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { data: path, error } = await supabase.rpc("remove_member_avatar", {
    p_group_id: parsed.data.groupId,
    p_user_id: parsed.data.userId,
  });
  if (error) return fail(fromDatabaseError(error, "remove_avatar"));
  // Le fichier appartient au membre : seule la clé de service peut l'effacer.
  if (path) await createAdminClient().storage.from(AVATAR_BUCKET).remove([path]);
  invalidateAfterWrite();
  return ok(undefined);
}
