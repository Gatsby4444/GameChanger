"use server";

import { z } from "zod";
import { RowId } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { fail, fromDatabaseError, ok, type ActionResult } from "@/lib/errors";
import { invalidateAfterWrite } from "./_shared";

// Le navigateur ne fait que signaler « je commence », « je suis là », « j'arrête » :
// la durée validée et les points sont calculés par la base (focus_* en SQL).

export async function focusStartAction(
  groupId: string,
  channelId: string | null,
): Promise<ActionResult<{ sessionId: string; startedAt: string }>> {
  await requireUser();
  if (
    !RowId.safeParse(groupId).success ||
    (channelId !== null && !RowId.safeParse(channelId).success)
  ) {
    return fail("invalid_input");
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("focus_start", {
    p_group_id: groupId,
    p_channel_id: channelId ?? undefined,
  });
  const row = data?.[0];
  if (error || !row) return fail(fromDatabaseError(error, "focus_start"));
  return ok({ sessionId: row.id, startedAt: row.started_at });
}

export async function focusHeartbeatAction(
  sessionId: string,
): Promise<ActionResult<{ active: boolean }>> {
  await requireUser();
  if (!RowId.safeParse(sessionId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("focus_heartbeat", { p_session_id: sessionId });
  const row = data?.[0];
  if (error || !row) return fail(fromDatabaseError(error, "focus_heartbeat"));
  return ok({ active: row.active });
}

export async function focusStopAction(
  sessionId: string,
  endedAt: string | null,
): Promise<ActionResult<{ validatedSeconds: number }>> {
  await requireUser();
  if (
    !RowId.safeParse(sessionId).success ||
    (endedAt !== null && !z.iso.datetime().safeParse(endedAt).success)
  ) {
    return fail("invalid_input");
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("focus_stop", {
    p_session_id: sessionId,
    p_ended_at: endedAt ?? undefined,
  });
  const row = data?.[0];
  if (error || !row) return fail(fromDatabaseError(error, "focus_stop"));
  invalidateAfterWrite();
  return ok({ validatedSeconds: row.validated_seconds });
}
