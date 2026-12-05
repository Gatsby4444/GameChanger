"use server";

import { z } from "zod";
import { RowId } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { fail, fromDatabaseError, ok, type ActionResult } from "@/lib/errors";
import { findProfileByHandle, type FoundProfile } from "@/lib/data/social";
import { normalizeHandle } from "@/lib/rules/handle";
import { invalidateAfterWrite } from "./_shared";

// Amis : la base tient toutes les règles (demande acceptée par l'autre, blocages).

export async function findByHandleAction(
  handle: string,
): Promise<ActionResult<FoundProfile | null>> {
  await requireUser();
  const normalized = normalizeHandle(handle);
  if (!normalized) return ok(null);
  return ok(await findProfileByHandle(normalized));
}

export async function sendFriendRequestAction(
  userId: string,
): Promise<ActionResult<{ status: "pending" | "accepted" }>> {
  await requireUser();
  if (!RowId.safeParse(userId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("send_friend_request", { p_user_id: userId });
  if (error) return fail(fromDatabaseError(error, "friend_request"));
  invalidateAfterWrite();
  return ok({ status: data === "accepted" ? "accepted" : "pending" });
}

export async function respondFriendRequestAction(
  requesterId: string,
  accept: boolean,
): Promise<ActionResult> {
  await requireUser();
  const parsed = z
    .object({ requesterId: RowId, accept: z.boolean() })
    .safeParse({ requesterId, accept });
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_friend_request", {
    p_requester_id: parsed.data.requesterId,
    p_accept: parsed.data.accept,
  });
  if (error) return fail(fromDatabaseError(error, "friend_respond"));
  invalidateAfterWrite();
  return ok(undefined);
}

/** Retirer un ami ou annuler une demande envoyée. */
export async function removeFriendAction(userId: string): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(userId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_friend", { p_user_id: userId });
  if (error) return fail(fromDatabaseError(error, "friend_remove"));
  invalidateAfterWrite();
  return ok(undefined);
}

export async function blockUserAction(userId: string): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(userId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("block_user", { p_user_id: userId });
  if (error) return fail(fromDatabaseError(error, "friend_block"));
  invalidateAfterWrite();
  return ok(undefined);
}

/** Changer son identifiant @ (format et unicité vérifiés par la base). */
export async function setHandleAction(handle: string): Promise<ActionResult<{ handle: string }>> {
  const user = await requireUser();
  const normalized = normalizeHandle(handle);
  if (!normalized) return fail("invalid_handle");
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ handle: normalized })
    .eq("id", user.id);
  if (error) {
    if (error.code === "23505") return fail("handle_taken");
    if (error.code === "23514") return fail("invalid_handle");
    return fail(fromDatabaseError(error, "set_handle"));
  }
  invalidateAfterWrite();
  return ok({ handle: normalized });
}
