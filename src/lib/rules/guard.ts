// Filtre gratuit, sans IA, des textes envoyés à l'IA : on écarte le charabia
// évident avant de payer un appel. Volontairement prudent : en cas de doute,
// le texte passe (le petit modèle de garde décide ensuite).

const VOWELS = /[aeiouyàâäéèêëîïôöùûüœæ]/i;

/** Vrai si le texte est clairement du charabia (« fjdkslq », « ???? », « aaaaaa »). */
export function isGibberish(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 3) return true;
  if (!/[\p{L}\p{N}]/u.test(trimmed)) return true;
  if (/^(.)\1{4,}$/u.test(trimmed.replace(/\s/g, ""))) return true;
  const words = trimmed.split(/\s+/).filter(Boolean);
  // Un « mot » plausible contient une voyelle, ou est un nombre / une formule courte.
  const plausible = words.filter(
    (word) => VOWELS.test(word) || /[\d=+\-*/^()$\\]/.test(word) || word.length <= 2,
  );
  const consonantRuns = words.filter((word) => /[bcdfghjklmnpqrstvwxz]{6,}/i.test(word));
  return plausible.length / words.length < 0.5 || consonantRuns.length > words.length / 2;
}
