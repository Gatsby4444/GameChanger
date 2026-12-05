// Règles des modules de questions (conversations avec l'IA partagées avec la classe).

/** Mots trop courants pour aider à retrouver une question. Forme sans accents. */
const STOP_WORDS = new Set([
  "les", "des", "une", "est", "sont", "pas", "plus", "pour", "dans", "avec", "sur", "par",
  "aux", "que", "qui", "quoi", "quel", "quelle", "quels", "quelles", "comment", "pourquoi",
  "quand", "comme", "mais", "donc", "car", "tout", "tous", "toute", "cette", "ces", "cet",
  "son", "ses", "mon", "mes", "ton", "tes", "nous", "vous", "ils", "elles", "elle", "faire",
  "fait", "peut", "peux", "faut", "veut", "dire", "entre", "aussi", "alors", "encore",
  "explique", "expliquer", "expliquez", "moi", "toi", "lui", "cela", "ceci", "ici", "bien",
  "tres", "trop", "avoir", "etre", "the", "and",
]); // prettier-ignore

/** Minuscules, sans accents (la base refait sa propre mise en forme : private.search_key). */
export function foldForSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/**
 * Mots utiles d'une question ou d'une recherche, pour trouver les modules proches.
 * La base refait la même mise en forme : ceci ne sert qu'à écarter les mots vides.
 */
export function extractSearchWords(text: string, max = 8): string[] {
  const words = foldForSearch(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word));
  return [...new Set(words)].slice(0, max);
}

/** Le titre se donne après la 1re question, puis toutes les 4 (5e, 9e…). */
export function shouldRetitle(questionCount: number): boolean {
  return questionCount >= 1 && (questionCount - 1) % 4 === 0;
}

/** Titre affiché : celui de l'IA, sinon le début de la 1re question. */
export function threadDisplayTitle(title: string | null, firstQuestion: string | null): string {
  if (title?.trim()) return title.trim();
  const question = (firstQuestion ?? "").replace(/\s+/g, " ").trim();
  if (!question) return "Question sans titre";
  return question.length > 80 ? `${question.slice(0, 79).trimEnd()}…` : question;
}

/** Qui a écrit le module, tel que la classe le voit. */
export function threadAuthorLabel(thread: {
  isMine: boolean;
  anonymous: boolean;
  authorName: string | null;
}): string {
  if (thread.isMine) return thread.anonymous ? "Toi (anonyme pour la classe)" : "Toi";
  if (thread.anonymous) return "Anonyme";
  return thread.authorName ?? "Un élève";
}
