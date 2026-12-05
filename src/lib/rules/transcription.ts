// Classement d'une transcription renvoyée par l'IA : lisible ou non.

export const UNREADABLE_MARKER = "[[ILLISIBLE]]";
const ILLEGIBLE_TAG = /\[illisible\]/gi;

/**
 * « unreadable » si l'IA l'a déclaré, si le texte est (presque) vide, ou si les
 * passages illisibles dominent (plus d'un tag [illisible] pour 15 mots lisibles).
 */
export function classifyTranscription(markdown: string): "ready" | "unreadable" {
  const text = markdown.trim();
  if (text.length === 0 || text.includes(UNREADABLE_MARKER)) return "unreadable";
  const illegible = text.match(ILLEGIBLE_TAG)?.length ?? 0;
  const words = text
    .replace(ILLEGIBLE_TAG, " ")
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  if (words < 8) return "unreadable";
  if (illegible > 0 && words / illegible < 15) return "unreadable";
  return "ready";
}
