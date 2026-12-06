"use server";

import { z } from "zod";
import { RowId } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { fail, fromDatabaseError, ok, type ActionResult } from "@/lib/errors";
import { countUnreadActivity, loadNoteComments } from "@/lib/data/comments";
import type { CommentData } from "@/lib/rules/comments";
import { COMMENTS } from "@/config/app";
import { invalidateAfterWrite } from "./_shared";

// Commentaires et Activité. Droits, anonymat, débit et destinataires de
// l'Activité sont tenus par les fonctions SQL : ces actions valident et relaient.

export async function listCommentsAction(noteId: string): Promise<ActionResult<CommentData[]>> {
  if (!RowId.safeParse(noteId).success) return fail("invalid_input");
  const comments = await loadNoteComments(noteId);
  return comments === null ? fail("unknown") : ok(comments);
}

const NewComment = z.object({
  noteId: RowId,
  body: z.string().trim().min(1).max(COMMENTS.maxChars),
  replyTo: RowId.nullable(),
});

/** Publie un commentaire (ou une réponse) et renvoie la liste à jour. */
export async function addCommentAction(
  input: z.input<typeof NewComment>,
): Promise<ActionResult<CommentData[]>> {
  await requireUser();
  const parsed = NewComment.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_note_comment", {
    p_note_id: parsed.data.noteId,
    p_body: parsed.data.body,
    ...(parsed.data.replyTo ? { p_reply_to: parsed.data.replyTo } : {}),
  });
  if (error) return fail(fromDatabaseError(error, "add_note_comment"));
  // Le nombre de commentaires affiché dans le salon change.
  invalidateAfterWrite();
  return listCommentsAction(parsed.data.noteId);
}

export async function deleteCommentAction(
  noteId: string,
  commentId: string,
): Promise<ActionResult<CommentData[]>> {
  await requireUser();
  if (!RowId.safeParse(noteId).success || !RowId.safeParse(commentId).success)
    return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_note_comment", { p_comment_id: commentId });
  if (error) return fail(fromDatabaseError(error, "delete_note_comment"));
  invalidateAfterWrite();
  return listCommentsAction(noteId);
}

/** Nombre d'alertes non lues (point sur l'onglet Accueil). */
export async function unreadActivityAction(): Promise<number> {
  return countUnreadActivity();
}

/** L'élève a vu son Activité : tout passe en lu. */
export async function markActivityReadAction(): Promise<ActionResult> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_activity_read");
  if (error) return fail(fromDatabaseError(error, "mark_activity_read"));
  return ok(undefined);
}
