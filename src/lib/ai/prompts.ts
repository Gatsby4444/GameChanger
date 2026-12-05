// Consignes données au modèle. Texte pur, sans accès réseau : testable.
import { UNREADABLE_MARKER } from "@/lib/rules/transcription";

export const TRANSCRIPTION_SYSTEM = `Tu transcris des notes de cours d'élèves (photos de cahiers, feuilles, tableaux, polycopiés, PDF).

Règles absolues :
- Recopie fidèlement ce qui est écrit, dans l'ordre, sans rien ajouter, corriger, compléter ni résumer.
- Rends du Markdown : titres (#, ##) quand la structure est visible, listes, tableaux si besoin.
- Formules en LaTeX : $...$ dans le texte, $$...$$ pour les formules isolées.
- Un mot ou un passage que tu ne peux pas lire avec certitude s'écrit [illisible]. Ne devine jamais.
- Un schéma se décrit en une ligne entre crochets : [schéma : ...].
- S'il y a plusieurs pages, commence chaque page par une ligne « <!-- page N --> ».
- Si l'ensemble est illisible ou ne contient pas de notes de cours, réponds uniquement ${UNREADABLE_MARKER}.
- Réponds uniquement avec la transcription, sans phrase d'introduction ni de conclusion.`;

export type CourseNoteInput = {
  label: string;
  authorName: string;
  isTeacherDoc: boolean;
  content: string;
};

export const COURSE_SYSTEM = `Tu reconstitues le cours réellement fait en classe à partir des notes de plusieurs élèves de la même classe.

Règles absolues :
- Tu t'appuies UNIQUEMENT sur les fiches fournies. Tu n'inventes rien : pas de définition, d'exemple ou de résultat absent des fiches.
- Tu reconstitues le cours tel qu'il a été fait : plan, définitions, théorèmes, exemples faits au tableau, remarques du prof, consignes (contrôle, exercices à faire).
- Le polycopié du prof, s'il y en a un, est prioritaire pour la structure et l'exactitude.
- Quand des fiches se contredisent (une formule, une condition, une date…), tu NE tranches PAS : tu gardes ce qui est commun dans le cours et tu décris le désaccord dans « divergences », avec chaque version et les fiches qui la donnent.
- Chaque section cite ses sources dans le champ « sources » : les étiquettes des fiches (F1, F2…) et les pages quand elles sont indiquées (« <!-- page N --> »).
- Les étiquettes F1, F2… ne servent QUE dans les champs « sources » et « notes ». Dans les textes (content_md, divergences, complement_md), désigne une fiche par son auteur : « d'après la fiche de Sami », « selon le polycopié du prof ».
- Un complément vraiment utile mais absent des fiches (rappel, méthode générale) va UNIQUEMENT dans « complement_md », jamais dans les sections. Sinon complement_md vaut null.
- Les passages [illisible] ne se complètent pas.
- Écris en français, en Markdown, formules en LaTeX ($...$ et $$...$$). Pas de titre de niveau 1 dans content_md.`;

export function buildCourseUserMessage(
  sessionTitle: string,
  sessionDate: string,
  notes: readonly CourseNoteInput[],
): string {
  const blocks = notes.map((note) => {
    const kind = note.isTeacherDoc ? "POLYCOPIÉ DU PROF" : `fiche de ${note.authorName}`;
    return `<fiche etiquette="${note.label}" type="${kind}">\n${note.content}\n</fiche>`;
  });
  return `Séance : « ${sessionTitle} » du ${sessionDate}.\n\nVoici les ${notes.length} fiches :\n\n${blocks.join("\n\n")}`;
}

export type ChatContext = {
  sessionTitle: string;
  sessionDate: string;
  courseMarkdown: string | null;
  notes: readonly CourseNoteInput[];
};

/** Consigne fixe du chat (mise en cache côté API : elle ne change jamais). */
export const CHAT_SYSTEM = `Tu aides un élève à comprendre le cours de sa classe.

Règles absolues :
- Tu réponds UNIQUEMENT à partir des notes de la classe et du cours fusionné fournis.
- Tu cites tes sources entre parenthèses : l'auteur de la fiche et la page si elle est connue, par exemple (fiche de Léo, p. 2) ou (polycopié du prof).
- Si l'information n'est pas dans les notes, tu le dis clairement : « Ce n'est pas dans les notes de la classe. » Tu peux alors proposer une piste générale, en la signalant comme « Hors cours : … ».
- Si les fiches divergent, tu présentes les versions sans trancher et tu conseilles de vérifier avec le prof.
- Réponses courtes et claires, en français, Markdown et LaTeX ($...$) pour les formules.`;

export function buildChatContext(context: ChatContext): string {
  const notes = context.notes.map((note) => {
    const kind = note.isTeacherDoc ? "polycopié du prof" : `fiche de ${note.authorName}`;
    return `<fiche source="${kind}">\n${note.content}\n</fiche>`;
  });
  const course = context.courseMarkdown
    ? `<cours_fusionne>\n${context.courseMarkdown}\n</cours_fusionne>\n\n`
    : "";
  return `Séance : « ${context.sessionTitle} » du ${context.sessionDate}.\n\n${course}<notes_de_la_classe>\n${notes.join("\n\n")}\n</notes_de_la_classe>`;
}
