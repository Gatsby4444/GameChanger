import "server-only";
import { createClient } from "@/lib/supabase/server";
import { groupReactionRows, type ReactionKind, type ReactionSummary } from "@/lib/rules/reactions";

// Réactions d'une liste d'éléments, lues par list_reactions (qui ne renvoie rien
// pour une classe dont l'élève n'est pas membre). Une demande par liste.
export async function loadReactions(
  kind: ReactionKind,
  ids: readonly string[],
): Promise<Map<string, ReactionSummary>> {
  if (ids.length === 0) return new Map();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_reactions", {
    p_kind: kind,
    p_ids: [...ids],
  });
  if (error) {
    console.error("[reactions] liste", error.code, error.message);
    return new Map();
  }
  return groupReactionRows(data ?? []);
}
