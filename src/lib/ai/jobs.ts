import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { transcribeNote } from "./transcribe";
import { maybeGenerateCourse } from "./course";

// Enchaînements de fond, lancés avec after() une fois la réponse envoyée.
// Ils sont « au mieux » (pas de file d'attente en V1) : une étape interrompue
// est rattrapée à la visite suivante de la séance (catchUpSession).

/** Après le dépôt d'une fiche : la lire, puis (re)générer le cours si le seuil est atteint. */
export async function processNewNote(noteId: string, sessionId: string): Promise<void> {
  await transcribeNote(noteId);
  await maybeGenerateCourse(sessionId, { force: false });
}

/**
 * À la visite d'une séance : relance les lectures bloquées ou échouées
 * (le verrou en base décide s'il est temps), puis le cours s'il est en retard.
 */
export async function catchUpSession(sessionId: string): Promise<void> {
  const db = createAdminClient();
  const { data } = await db
    .from("notes")
    .select("id, transcription:note_transcriptions!inner(status)")
    .eq("session_id", sessionId)
    .in("transcription.status", ["pending", "failed"]);
  for (const row of data ?? []) {
    await transcribeNote(row.id);
  }
  await maybeGenerateCourse(sessionId, { force: false });
}
