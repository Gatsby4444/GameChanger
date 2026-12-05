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

/** Titre affiché : celui de l'IA, sinon le début de la 1re question. */
export function threadDisplayTitle(title: string | null, firstQuestion: string | null): string {
  if (title?.trim()) return title.trim();
  const question = (firstQuestion ?? "").replace(/\s+/g, " ").trim();
  if (!question) return "Question sans titre";
  return question.length > 80 ? `${question.slice(0, 79).trimEnd()}…` : question;
}

type ThreadPeople = {
  isMine: boolean;
  shared: boolean;
  anonymous: boolean;
  /** Toujours null pour un module anonyme (la base ne le donne pas). */
  authorName: string | null;
};

/** Sous-titre d'un module ouvert : qui l'a posé, et pour l'auteur, qui peut le lire. */
export function threadSubtitle(thread: ThreadPeople): string {
  if (thread.isMine) {
    if (!thread.shared) return "Ta question · privée";
    return thread.anonymous
      ? "Ta question · anonyme pour la classe"
      : "Ta question · visible par la classe";
  }
  if (thread.anonymous) return "Question anonyme";
  return `Question de ${thread.authorName ?? "un élève"}`;
}

/** Auteur dans la liste des questions. */
export function threadListAuthor(thread: ThreadPeople): string {
  if (thread.isMine) return "Ta question";
  if (thread.anonymous) return "Anonyme";
  return thread.authorName ?? "Un élève";
}

/** Rappel, sous la saisie, de qui pourra lire la prochaine question. */
export function newQuestionAudience(shared: boolean, anonymous: boolean): string {
  if (!shared) return "Privée";
  return anonymous ? "Visible par ta classe, sans ton prénom" : "Visible par ta classe";
}

/** Le titre se recalcule tant qu'il risque d'être vague (3 premières questions), puis toutes les 4. */
export function shouldRetitle(questionCount: number): boolean {
  return questionCount >= 1 && (questionCount <= 3 || (questionCount - 1) % 4 === 0);
}
