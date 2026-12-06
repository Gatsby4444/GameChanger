"use server";

import { z } from "zod";
import { RowId, SectionInput } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { fail, fromDatabaseError, ok, type ActionResult } from "@/lib/errors";
import { isValidInviteCode } from "@/lib/rules/invite-code";
import { invalidateAfterWrite } from "./_shared";

const CreateGroup = z.union([
  z.object({ name: z.string().trim().min(1).max(80), establishmentId: RowId }),
  z.object({
    name: z.string().trim().min(1).max(80),
    establishmentName: z.string().trim().min(2).max(120),
    establishmentCity: z.string().trim().min(1).max(80),
  }),
]);

export async function createGroupAction(
  input: z.input<typeof CreateGroup>,
): Promise<ActionResult<{ groupId: string }>> {
  await requireUser();
  const parsed = CreateGroup.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const data = parsed.data;
  const { data: groupId, error } = await supabase.rpc("create_group", {
    p_name: data.name,
    p_establishment_id: "establishmentId" in data ? data.establishmentId : undefined,
    p_establishment_name: "establishmentName" in data ? data.establishmentName : undefined,
    p_establishment_city: "establishmentCity" in data ? data.establishmentCity : undefined,
  });
  if (error || !groupId) return fail(fromDatabaseError(error, "create_group"));
  invalidateAfterWrite();
  return ok({ groupId });
}

const Join = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("code"), value: z.string().refine(isValidInviteCode) }),
  z.object({ kind: z.literal("id"), value: RowId }),
  z.object({ kind: z.literal("token"), value: z.string().min(10).max(100) }),
]);

export async function joinGroupAction(
  input: z.input<typeof Join>,
): Promise<ActionResult<{ groupId: string }>> {
  await requireUser();
  const parsed = Join.safeParse(input);
  if (!parsed.success) return fail(input.kind === "code" ? "group_not_found" : "invalid_input");
  const supabase = await createClient();
  const { data: groupId, error } = await supabase.rpc("join_group", {
    p_kind: parsed.data.kind,
    p_value: parsed.data.value,
  });
  if (error || !groupId) return fail(fromDatabaseError(error, "join_group"));
  invalidateAfterWrite();
  return ok({ groupId });
}

export type EstablishmentHit = { id: string; name: string; city: string; groupsCount: number };

export async function searchEstablishmentsAction(query: string): Promise<EstablishmentHit[]> {
  await requireUser();
  const text = String(query ?? "")
    .trim()
    .slice(0, 100);
  if (text.length < 2) return [];
  const supabase = await createClient();
  const { data } = await supabase.rpc("search_establishments", { p_query: text });
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    city: row.city,
    groupsCount: row.groups_count,
  }));
}

export type EstablishmentGroup = {
  id: string;
  name: string;
  memberCount: number;
  isMember: boolean;
};

export async function listEstablishmentGroupsAction(
  establishmentId: string,
): Promise<EstablishmentGroup[]> {
  await requireUser();
  if (!RowId.safeParse(establishmentId).success) return [];
  const supabase = await createClient();
  const { data } = await supabase.rpc("list_establishment_groups", {
    p_establishment_id: establishmentId,
  });
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    memberCount: row.member_count,
    isMember: row.is_member,
  }));
}

export async function regenerateInviteAction(groupId: string): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(groupId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("regenerate_invite", { p_group_id: groupId });
  if (error) return fail(fromDatabaseError(error, "regenerate_invite"));
  invalidateAfterWrite();
  return ok(undefined);
}

/** Retirer un membre (admin) ou quitter la classe (soi-même) : la RLS décide. */
export async function removeMemberAction(groupId: string, userId: string): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(groupId).success || !RowId.safeParse(userId).success)
    return fail("invalid_input");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("group_members")
    .delete()
    .eq("group_id", groupId)
    .eq("user_id", userId)
    .select("user_id");
  if (error) return fail(fromDatabaseError(error, "remove_member"));
  if (!data || data.length === 0) return fail("not_group_admin");
  invalidateAfterWrite();
  return ok(undefined);
}

const NewChannel = z.object({
  groupId: RowId,
  name: z.string().trim().min(1).max(40),
  section: SectionInput.default(null),
});

export async function createChannelAction(
  input: z.input<typeof NewChannel>,
): Promise<ActionResult<{ channelId: string }>> {
  const user = await requireUser();
  const parsed = NewChannel.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { count } = await supabase
    .from("channels")
    .select("id", { count: "exact", head: true })
    .eq("group_id", parsed.data.groupId);
  const { data, error } = await supabase
    .from("channels")
    .insert({
      group_id: parsed.data.groupId,
      name: parsed.data.name,
      section: parsed.data.section,
      position: count ?? 0,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error || !data) return fail(fromDatabaseError(error, "create_channel", "channel_exists"));
  invalidateAfterWrite();
  return ok({ channelId: data.id });
}
