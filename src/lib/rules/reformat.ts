// « Réorganiser avec l'IA » : l'IA remet en forme le texte d'un élève sans rien
// ajouter ni retirer. Le serveur le vérifie au lieu de lui faire confiance.

import { foldForSearch } from "./threads";

/** Lettres et chiffres d'un texte, sans la mise en forme (#, *, -, espaces…). */
function contentLetters(text: string): string {
  return foldForSearch(text).replace(/[^\p{L}\p{N}]/gu, "");
}

/**
 * Vrai si la version remise en forme garde (presque) tout le contenu : au moins
 * 85 % des lettres et chiffres, et pas plus de 130 % (l'IA n'invente pas de
 * paragraphe). Une mise en forme ajoute surtout des symboles, pas des mots.
 */
export function reformatKeepsContent(before: string, after: string): boolean {
  const original = contentLetters(before).length;
  const result = contentLetters(after).length;
  if (original === 0) return false;
  const ratio = result / original;
  return ratio >= 0.85 && ratio <= 1.3;
}

/** Retire l'emballage que l'IA met parfois autour du texte (```markdown … ```). */
export function unwrapMarkdown(text: string): string {
  const trimmed = text.trim();
  const fenced = /^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/i.exec(trimmed);
  return (fenced?.[1] ?? trimmed).trim();
}
