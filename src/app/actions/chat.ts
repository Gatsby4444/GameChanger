"use server";

import { z } from "zod";
import { RowId } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { fail, fromDatabaseError, ok, type ActionResult } from "@/lib/errors";
import {
  listChatMembers,
  loadChatMessages,
  type ChatMember,
  type ChatMessage,
} from "@/lib/data/chat";
import { CHANNEL_CHAT } from "@/config/app";
import { invalidateAfterWrite } from "./_shared";

// Chat d'une matière. Qui lit, qui écrit, débit et droits de suppression sont
// tenus par les fonctions SQL : ces actions valident l'entrée et relaient.

export async function listChatMessagesAction(
  channelId: string,
  before: string | null = null,
): Promise<ActionResult<ChatMessage[]>> {
  const parsed = z
    .object({ channelId: RowId, before: z.iso.datetime({ offset: true }).nullable() })
    .safeParse({ channelId, before });
  if (!parsed.success) return fail("invalid_input");
  const messages = await loadChatMessages(
    parsed.data.channelId,
    parsed.data.before,
    CHANNEL_CHAT.pageSize,
  );
  return messages === null ? fail("unknown") : ok(messages);
}

const NewMessage = z.object({
  channelId: RowId,
  body: z.string().trim().min(1).max(CHANNEL_CHAT.maxChars),
});

export async function sendChatMessageAction(
  input: z.input<typeof NewMessage>,
): Promise<ActionResult> {
  await requireUser();
  const parsed = NewMessage.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_channel_message", {
    p_channel_id: parsed.data.channelId,
    p_body: parsed.data.body,
  });
  if (error) return fail(fromDatabaseError(error, "send_channel_message"));
  return ok(undefined);
}

export async function deleteChatMessageAction(messageId: string): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(messageId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_channel_message", { p_message_id: messageId });
  if (error) return fail(fromDatabaseError(error, "delete_channel_message"));
  return ok(undefined);
}

/** Rejoindre, quitter, couper ou rétablir les pastilles d'un chat. */
export async function setChatMembershipAction(
  channelId: string,
  change: "join" | "leave" | "mute" | "unmute",
): Promise<ActionResult> {
  await requireUser();
  const parsed = z
    .object({ channelId: RowId, change: z.enum(["join", "leave", "mute", "unmute"]) })
    .safeParse({ channelId, change });
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const id = parsed.data.channelId;
  const { error } =
    parsed.data.change === "join"
      ? await supabase.rpc("join_channel_chat", { p_channel_id: id })
      : parsed.data.change === "leave"
        ? await supabase.rpc("leave_channel_chat", { p_channel_id: id })
        : await supabase.rpc("set_channel_chat_muted", {
            p_channel_id: id,
            p_muted: parsed.data.change === "mute",
          });
  if (error) return fail(fromDatabaseError(error, `chat_${parsed.data.change}`));
  invalidateAfterWrite();
  return ok(undefined);
}

/** L'élève a vu la matière (fiches) ou son chat : sa pastille s'éteint. */
export async function markChannelSeenAction(
  channelId: string,
  chat: boolean,
): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(channelId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_channel_seen", {
    p_channel_id: channelId,
    p_chat: chat,
  });
  if (error) return fail(fromDatabaseError(error, "mark_channel_seen"));
  return ok(undefined);
}

export async function listChatMembersAction(
  channelId: string,
): Promise<ActionResult<ChatMember[]>> {
  if (!RowId.safeParse(channelId).success) return fail("invalid_input");
  return ok(await listChatMembers(channelId));
}
