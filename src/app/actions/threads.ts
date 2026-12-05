"use server";

import { z } from "zod";
import { RowId } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { fail, fromDatabaseError, ok, type ActionResult } from "@/lib/errors";
import {
  getThreadMessages,
  listSessionThreads,
  type ThreadMessage,
  type ThreadSummary,
} from "@/lib/data/threads";
import { extractSearchWords } from "@/lib/rules/threads";
import { invalidateAfterWrite } from "./_shared";

// Modules de questions. Les droits (auteur, admin, membre, anonymat) sont tenus
// par les fonctions SQL : ces actions valident l'entrée et relaient.

const Ids = z.object({ sessionId: RowId, threadId: RowId });

/** Modules de la séance ; avec un texte, ceux qui contiennent ses mots utiles. */
export async function searchThreadsAction(
  sessionId: string,
  text: string,
): Promise<ActionResult<ThreadSummary[]>> {
  await requireUser();
  const parsed = z
    .object({ sessionId: RowId, text: z.string().max(2000) })
    .safeParse({ sessionId, text });
  if (!parsed.success) return fail("invalid_input");
  const words = extractSearchWords(parsed.data.text);
  // Un texte sans mot utile (« pourquoi ? ») ne cherche rien plutôt que tout montrer.
  if (parsed.data.text.trim() && words.length === 0) return ok([]);
  return ok(await listSessionThreads(parsed.data.sessionId, words));
}

export async function openThreadAction(
  sessionId: string,
  threadId: string,
): Promise<ActionResult<{ thread: ThreadSummary; messages: ThreadMessage[] }>> {
  await requireUser();
  const parsed = Ids.safeParse({ sessionId, threadId });
  if (!parsed.success) return fail("invalid_input");
  const [threads, messages] = await Promise.all([
    listSessionThreads(parsed.data.sessionId),
    getThreadMessages(parsed.data.threadId),
  ]);
  const thread = threads.find((item) => item.id === parsed.data.threadId);
  if (!thread) return fail("not_found");
  return ok({ thread, messages });
}

export async function setThreadVisibilityAction(
  threadId: string,
  shared: boolean,
  anonymous: boolean,
): Promise<ActionResult> {
  await requireUser();
  const parsed = z
    .object({ threadId: RowId, shared: z.boolean(), anonymous: z.boolean() })
    .safeParse({ threadId, shared, anonymous });
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_thread_visibility", {
    p_thread_id: parsed.data.threadId,
    p_shared: parsed.data.shared,
    p_anonymous: parsed.data.anonymous,
  });
  if (error) return fail(fromDatabaseError(error, "thread_visibility"));
  invalidateAfterWrite();
  return ok(undefined);
}

export async function toggleThreadUsefulAction(
  threadId: string,
): Promise<ActionResult<{ useful: boolean }>> {
  await requireUser();
  if (!RowId.safeParse(threadId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("toggle_thread_useful", { p_thread_id: threadId });
  if (error) return fail(fromDatabaseError(error, "thread_useful"));
  invalidateAfterWrite();
  return ok({ useful: data === true });
}

export async function setThreadHiddenAction(
  threadId: string,
  hidden: boolean,
): Promise<ActionResult> {
  await requireUser();
  const parsed = z.object({ threadId: RowId, hidden: z.boolean() }).safeParse({ threadId, hidden });
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_thread_hidden", {
    p_thread_id: parsed.data.threadId,
    p_hidden: parsed.data.hidden,
  });
  if (error) return fail(fromDatabaseError(error, "thread_hidden"));
  invalidateAfterWrite();
  return ok(undefined);
}

/** « Continuer de mon côté » : copie privée du module, à moi. */
export async function forkThreadAction(
  threadId: string,
): Promise<ActionResult<{ threadId: string }>> {
  await requireUser();
  if (!RowId.safeParse(threadId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("fork_thread", { p_thread_id: threadId });
  if (error || !data) return fail(fromDatabaseError(error, "thread_fork"));
  invalidateAfterWrite();
  return ok({ threadId: data });
}
