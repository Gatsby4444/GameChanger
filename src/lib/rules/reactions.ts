// Réactions avec les emojis de la mascotte. La liste fait foi pour la base
// (contrainte CHECK de la migration 20261206150000) et pour l'écran.
// Règle : UNE réaction par élève et par élément, modifiable (décision de Jay, 2026-12-06).

export const REACTIONS = ["adore", "wow", "top", "cool", "merci"] as const;
export type ReactionId = (typeof REACTIONS)[number];

export const REACTION_KINDS = ["note", "comment", "message"] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];

export const REACTION_LABELS: Record<ReactionId, string> = {
  adore: "J'adore",
  wow: "Waouh",
  top: "Top",
  cool: "Trop cool",
  merci: "Merci",
};

/** Image de l'emoji : 64 px pour les pastilles, 128 px pour le choix, 256 px en grand. */
export function reactionSrc(id: ReactionId, size: 64 | 128 | 256 = 128): string {
  return `/emojis/${id}-${size}.webp`;
}

/** Réactions d'un élément : un compteur par emoji, et la mienne. */
export type ReactionSummary = {
  counts: Partial<Record<ReactionId, number>>;
  mine: ReactionId | null;
};

export const NO_REACTIONS: ReactionSummary = { counts: {}, mine: null };

export function isReactionId(value: unknown): value is ReactionId {
  return typeof value === "string" && (REACTIONS as readonly string[]).includes(value);
}

export function isReactionKind(value: unknown): value is ReactionKind {
  return typeof value === "string" && (REACTION_KINDS as readonly string[]).includes(value);
}

/**
 * Ce que devient un résumé quand je touche un emoji : le même emoji retire ma
 * réaction, un autre la remplace. Sert à l'affichage immédiat, le serveur tenant
 * la même règle (set_reaction).
 */
export function nextReaction(current: ReactionId | null, touched: ReactionId): ReactionId | null {
  return current === touched ? null : touched;
}

export function applyReaction(summary: ReactionSummary, next: ReactionId | null): ReactionSummary {
  const counts = { ...summary.counts };
  if (summary.mine) {
    const left = (counts[summary.mine] ?? 1) - 1;
    if (left > 0) counts[summary.mine] = left;
    else delete counts[summary.mine];
  }
  if (next) counts[next] = (counts[next] ?? 0) + 1;
  return { counts, mine: next };
}

/** Emojis présents, du plus utilisé au moins utilisé (ordre de la liste à égalité). */
export function sortedReactions(summary: ReactionSummary): { id: ReactionId; count: number }[] {
  return REACTIONS.flatMap((id) => {
    const count = summary.counts[id] ?? 0;
    return count > 0 ? [{ id, count }] : [];
  }).sort((a, b) => b.count - a.count);
}

export function totalReactions(summary: ReactionSummary): number {
  return Object.values(summary.counts).reduce((sum, n) => sum + (n ?? 0), 0);
}

/** Range les lignes renvoyées par list_reactions par élément. */
export function groupReactionRows(
  rows: readonly { target_id: string; emoji: string; total: number; mine: boolean }[],
): Map<string, ReactionSummary> {
  const out = new Map<string, ReactionSummary>();
  for (const row of rows) {
    if (!isReactionId(row.emoji)) continue;
    const summary = out.get(row.target_id) ?? { counts: {}, mine: null };
    summary.counts[row.emoji] = row.total;
    if (row.mine) summary.mine = row.emoji;
    out.set(row.target_id, summary);
  }
  return out;
}
