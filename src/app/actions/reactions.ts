"use server";

import { requireUser } from "@/lib/auth";
import { RowId } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import { fail, fromDatabaseError, ok, type ActionResult } from "@/lib/errors";
import { isReactionId, isReactionKind } from "@/lib/rules/reactions";
import { invalidateAfterWrite } from "./_shared";

// Réagir avec un emoji de la mascotte. Droits (membre de la classe) et règle « une
// réaction par élève » sont tenus par set_reaction ; l'action valide et relaie.

/** Pose ma réaction (emoji) ou la retire (null). */
export async function setReactionAction(
  kind: unknown,
  id: unknown,
  emoji: unknown,
): Promise<ActionResult> {
  await requireUser();
  if (!isReactionKind(kind) || !RowId.safeParse(id).success) return fail("invalid_input");
  if (emoji !== null && !isReactionId(emoji)) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_reaction", {
    p_kind: kind,
    p_id: id as string,
    // La fonction SQL accepte null (retirer) ; le type généré ne le dit pas.
    p_emoji: emoji as string,
  });
  if (error) return fail(fromDatabaseError(error, "reactions"));
  invalidateAfterWrite();
  return ok(undefined);
}
