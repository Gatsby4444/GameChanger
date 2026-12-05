import { z } from "zod";
import { Constants } from "@/lib/supabase/database.types";

// Réponse structurée de l'IA quand elle lit une fiche : le type de fiche et le texte.
export const TranscriptionOutputSchema = z.object({
  // Les types possibles sont ceux de la base (note_content_kind), sans copie à la main.
  type: z.enum(Constants.public.Enums.note_content_kind).describe("Type de la fiche"),
  texte: z.string().describe("Transcription Markdown fidèle"),
  titre: z.string().describe("Titre court (3 à 8 mots) du sujet de la fiche"),
  polycopie: z
    .boolean()
    .describe(
      "Vrai si c'est un document imprimé distribué par le prof (polycopié, énoncé imprimé)",
    ),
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

/**
 * Une fiche lue en plusieurs lots est un polycopié du prof si la majorité des
 * lots le disent (un élève qui glisse une page imprimée dans ses notes reste l'auteur).
 */
export function isTeacherDocument(parts: readonly TranscriptionOutput[]): boolean {
  const yes = parts.filter((part) => part.polycopie).length;
  return parts.length > 0 && yes * 2 > parts.length;
}

/** Titre de la fiche : celui du premier lot (le début de la fiche), nettoyé. */
export function ficheTitle(parts: readonly TranscriptionOutput[]): string | null {
  const title = (parts[0]?.titre ?? "")
    .replace(/^[«"'\s]+|[»"'.\s]+$/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 120);
  return title.length >= 2 ? title : null;
}
