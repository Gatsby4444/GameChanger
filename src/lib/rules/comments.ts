// Commentaires sous une fiche et Activité : règles d'affichage pures (testées),
// sans accès au réseau. Les droits (qui lit, qui supprime, anonymat) sont tenus
// par la base ; ici on ne fait que présenter ce qu'elle a renvoyé.

import type { Enums } from "@/lib/supabase/types";
import type { ReactionSummary } from "./reactions";

/** Un commentaire tel que la base le renvoie (prénom absent pour l'auteur anonyme). */
export type CommentData = {
  id: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  authorName: string | null;
  authorAvatarUrl: string | null;
  authorAnonymous: boolean;
  isNoteAuthor: boolean;
  isMine: boolean;
  canDelete: boolean;
  replyToName: string | null;
  replyToAnonymous: boolean;
  /** J'ai dit « Ça m'a aidé » (visible seulement par moi). */
  helpedMe: boolean;
  reactions: ReactionSummary;
};

/** Un fil : un commentaire de tête et ses réponses (un seul niveau, comme Instagram). */
export type CommentThread = { comment: CommentData; replies: CommentData[] };

/**
 * Range les commentaires en fils, dans l'ordre d'arrivée. Une réponse dont le
 * commentaire de tête n'est pas dans la liste n'est pas montrée (supprimé entre-temps).
 */
export function buildCommentThreads(comments: readonly CommentData[]): CommentThread[] {
  const byTime = [...comments].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const threads = new Map<string, CommentThread>();
  for (const comment of byTime) {
    if (comment.parentId === null) threads.set(comment.id, { comment, replies: [] });
  }
  for (const comment of byTime) {
    if (comment.parentId !== null) threads.get(comment.parentId)?.replies.push(comment);
  }
  return [...threads.values()];
}

/** Nom affiché de l'auteur d'un commentaire. */
export function commentAuthorLabel(
  comment: Pick<CommentData, "authorName" | "authorAnonymous" | "isMine">,
): string {
  if (comment.authorAnonymous) return comment.isMine ? "Toi · anonyme" : "Anonyme";
  return comment.authorName ?? "Un élève";
}

/** Mention en tête d'une réponse (« @Inès »), ou null pour un commentaire de tête. */
export function replyMention(
  comment: Pick<CommentData, "parentId" | "replyToName" | "replyToAnonymous">,
): string | null {
  if (comment.parentId === null) return null;
  if (comment.replyToAnonymous) return "@Anonyme";
  return comment.replyToName ? `@${comment.replyToName}` : null;
}

/** Nombre de commentaires sous une fiche, dans la phrase du salon. */
export function commentCountLabel(count: number): string {
  if (count <= 0) return "Commenter";
  return count === 1 ? "1 commentaire" : `${count} commentaires`;
}

/** Les genres d'activité viennent de la base (une seule liste, ERREURS P11). */
export type ActivityKind = Enums<"activity_kind">;

/** Phrase d'une ligne d'Activité (« Inès a commenté ta fiche »). */
export function activitySentence(
  kind: ActivityKind,
  actor: { name: string | null; anonymous: boolean },
): { actor: string; action: string } {
  const who = actor.anonymous ? "L'auteur anonyme de la fiche" : (actor.name ?? "Un élève");
  switch (kind) {
    case "note_comment":
      return { actor: who, action: "a commenté ta fiche" };
    case "comment_reply":
      return { actor: who, action: "a répondu à ton commentaire" };
    case "comment_helpful":
      // Pas de chiffre : au-delà des plafonds du jour, la base ne donne pas d'XP.
      return { actor: who, action: "a trouvé ta réponse utile" };
  }
}
