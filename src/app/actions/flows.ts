"use server";

import { z } from "zod";
import { RowId } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { fail, fromDatabaseError, ok, type ActionResult } from "@/lib/errors";
import { Constants } from "@/lib/supabase/database.types";
import { invalidateAfterWrite } from "./_shared";

// Flows : réclamer une quête (mot plié), porter un objet, « Ça m'a aidé ».
// Tout est vérifié et compté par les fonctions SQL : ces actions relaient.

/** Ce qu'un mot plié a donné, et le niveau avant / après (pour l'animation). */
export type FoldResult = {
  kind: "item" | "freeze" | "xp";
  itemId: string | null;
  xpGained: number;
  levelBefore: number;
  levelAfter: number;
};

type ClaimRow = {
  kind: string;
  item_id: string | null;
  xp_gained: number;
  level_before: number;
  level_after: number;
};

function toFold(row: ClaimRow | undefined): FoldResult | null {
  if (!row) return null;
  const kind = row.kind === "item" || row.kind === "freeze" ? row.kind : "xp";
  return {
    kind,
    itemId: row.item_id,
    xpGained: row.xp_gained,
    levelBefore: row.level_before,
    levelAfter: row.level_after,
  };
}

export async function claimDailyQuestAction(key: string): Promise<ActionResult<FoldResult>> {
  await requireUser();
  if (
    !z
      .string()
      .regex(/^[a-z0-9_]{1,30}$/)
      .safeParse(key).success
  )
    return fail("invalid_input");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_daily_quest", { p_key: key });
  if (error) return fail(fromDatabaseError(error, "claim_daily_quest"));
  const fold = toFold(data?.[0]);
  if (!fold) return fail("unknown");
  invalidateAfterWrite();
  return ok(fold);
}

export async function claimClassQuestAction(groupId: string): Promise<ActionResult<FoldResult>> {
  await requireUser();
  if (!RowId.safeParse(groupId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_class_quest", { p_group_id: groupId });
  if (error) return fail(fromDatabaseError(error, "claim_class_quest"));
  const fold = toFold(data?.[0]);
  if (!fold) return fail("unknown");
  invalidateAfterWrite();
  return ok(fold);
}

const Equip = z.object({
  kind: z.enum(["frame", "flame"]),
  itemId: z
    .string()
    .regex(/^[a-z0-9_]{2,40}$/)
    .nullable(),
});

/** Porter un cadre ou une flamme (null : retirer le cadre). */
export async function equipItemAction(
  kind: "frame" | "flame",
  itemId: string | null,
): Promise<ActionResult> {
  await requireUser();
  const parsed = Equip.safeParse({ kind, itemId });
  if (!parsed.success || !Constants.public.Enums.reward_kind.includes(parsed.data.kind))
    return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("equip_item", {
    p_kind: parsed.data.kind,
    ...(parsed.data.itemId ? { p_item_id: parsed.data.itemId } : {}),
  });
  if (error) return fail(fromDatabaseError(error, "equip_item"));
  invalidateAfterWrite();
  return ok(undefined);
}

/** « Ça m'a aidé » : visible seulement par moi ; l'auteur gagne de l'XP. */
export async function markHelpfulAction(commentId: string): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(commentId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_comment_helpful", { p_comment_id: commentId });
  if (error) return fail(fromDatabaseError(error, "mark_comment_helpful"));
  return ok(undefined);
}
