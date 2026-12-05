import { z } from "zod";

// Réponse structurée de l'IA quand elle lit une fiche : le type de fiche et le texte.
export const TranscriptionOutputSchema = z.object({
  type: z.enum(["cours", "exercice", "brouillon", "autre"]).describe("Type de la fiche"),
  texte: z.string().describe("Transcription Markdown fidèle"),
});

export type TranscriptionOutput = z.infer<typeof TranscriptionOutputSchema>;

/**
 * Une fiche lue en plusieurs lots : son type est celui qui couvre le plus de lots
 * (en cas d'égalité, celui du premier lot).
 */
export function mainContentKind(
  parts: readonly TranscriptionOutput[],
): TranscriptionOutput["type"] | null {
  const counts = new Map<TranscriptionOutput["type"], number>();
  for (const part of parts) counts.set(part.type, (counts.get(part.type) ?? 0) + 1);
  let best: TranscriptionOutput["type"] | null = null;
  for (const part of parts) {
    if (best === null || (counts.get(part.type) ?? 0) > (counts.get(best) ?? 0)) best = part.type;
  }
  return best;
}
