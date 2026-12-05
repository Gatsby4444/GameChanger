"use server";

import { after } from "next/server";
import { z } from "zod";
import { RowId } from "@/lib/validation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/auth";
import { fail, fromDatabaseError, ok, type ActionResult } from "@/lib/errors";
import { UPLOAD } from "@/config/app";
import { processNewNote } from "@/lib/ai/jobs";
import { maybeGenerateCourse } from "@/lib/ai/course";
import { transcribeNote } from "@/lib/ai/transcribe";
import { getGroup } from "@/lib/data/groups";
import { guardStudentContext } from "@/lib/ai/guard";
import { invalidateAfterWrite } from "./_shared";

const NewSession = z.object({
  channelId: RowId,
  date: z.iso.date(),
  title: z.string().trim().min(1).max(120),
});

export async function createSessionAction(
  input: z.input<typeof NewSession>,
): Promise<ActionResult<{ sessionId: string }>> {
  const user = await requireUser();
  const parsed = NewSession.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sessions")
    .insert({
      channel_id: parsed.data.channelId,
      session_date: parsed.data.date,
      title: parsed.data.title,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error || !data) return fail(fromDatabaseError(error, "create_session"));
  invalidateAfterWrite();
  return ok({ sessionId: data.id });
}

const NewNote = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("text"),
    noteId: RowId,
    sessionId: RowId,
    isTeacherDoc: z.boolean(),
    context: z.string().trim().max(300).optional(),
    text: z.string().trim().min(20).max(50_000),
  }),
  z.object({
    source: z.enum(["photo", "pdf"]),
    noteId: RowId,
    sessionId: RowId,
    isTeacherDoc: z.boolean(),
    context: z.string().trim().max(300).optional(),
    fileNames: z
      .array(z.string().regex(/^\d{1,2}\.(jpg|png|webp|pdf)$/))
      .min(1)
      .max(UPLOAD.maxPages),
  }),
]);

/**
 * Enregistre une fiche après l'envoi de ses fichiers vers le stockage, puis
 * lance sa lecture par l'IA en arrière-plan. Le chemin des fichiers est
 * reconstruit ici (jamais repris tel quel du navigateur) et revérifié en base.
 */
export async function createNoteAction(
  input: z.input<typeof NewNote>,
): Promise<ActionResult<{ noteId: string }>> {
  const user = await requireUser();
  const parsed = NewNote.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const note = parsed.data;
  const supabase = await createClient();

  const { data: session } = await supabase
    .from("sessions")
    .select("id, group_id")
    .eq("id", note.sessionId)
    .maybeSingle();
  if (!session) return fail("not_found");

  // Les précisions partent chez l'IA de toute la classe : on écarte ce qui ressemble
  // à une consigne donnée à l'IA ou qui n'a rien à voir avec la fiche.
  const context = note.context ? note.context : null;
  if (context && (await guardStudentContext(context)) === "refused") return fail("context_refused");

  let storagePaths: string[] = [];
  if (note.source !== "text") {
    const folder = `${session.group_id}/${session.id}/${note.noteId}`;
    const { data: listed, error: listError } = await supabase.storage
      .from(UPLOAD.bucket)
      .list(folder, { limit: 100 });
    if (listError) return fail("upload_failed");
    const present = new Set((listed ?? []).map((file) => file.name));
    if (!note.fileNames.every((name) => present.has(name))) return fail("upload_failed");
    storagePaths = note.fileNames.map((name) => `${folder}/${name}`);
  }

  const { error } = await supabase.from("notes").insert({
    id: note.noteId,
    session_id: note.sessionId,
    author_id: user.id,
    source: note.source,
    is_teacher_doc: note.isTeacherDoc,
    storage_paths: storagePaths,
    text_content: note.source === "text" ? note.text : null,
    student_context: context,
  });
  if (error) return fail(fromDatabaseError(error, "create_note"));

  after(async () => {
    if (note.source === "text") {
      await maybeGenerateCourse(note.sessionId, { force: false });
    } else {
      await processNewNote(note.noteId, note.sessionId);
    }
  });

  invalidateAfterWrite();
  return ok({ noteId: note.noteId });
}

/** Supprime une fiche (auteur ou admin : la RLS décide), puis ses fichiers. */
export async function deleteNoteAction(noteId: string): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(noteId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notes")
    .delete()
    .eq("id", noteId)
    .select("storage_paths");
  if (error) return fail(fromDatabaseError(error, "delete_note"));
  const deleted = data?.[0];
  if (!deleted) return fail("not_group_admin");
  if (deleted.storage_paths.length > 0) {
    // Droit déjà vérifié par la suppression ci-dessus ; la clé de service
    // permet à un admin d'effacer aussi les fichiers déposés par un autre élève.
    const { error: removeError } = await createAdminClient()
      .storage.from(UPLOAD.bucket)
      .remove(deleted.storage_paths);
    if (removeError) console.error("[delete_note] fichiers", removeError.message);
  }
  invalidateAfterWrite();
  return ok(undefined);
}

export async function toggleThanksAction(
  noteId: string,
): Promise<ActionResult<{ thanked: boolean }>> {
  const user = await requireUser();
  if (!RowId.safeParse(noteId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { data: removed, error: deleteError } = await supabase
    .from("note_thanks")
    .delete()
    .eq("note_id", noteId)
    .eq("user_id", user.id)
    .select("id");
  if (deleteError) return fail(fromDatabaseError(deleteError, "thanks"));
  if (removed && removed.length > 0) {
    invalidateAfterWrite();
    return ok({ thanked: false });
  }
  const { error } = await supabase
    .from("note_thanks")
    .insert({ note_id: noteId, user_id: user.id });
  if (error) return fail(fromDatabaseError(error, "thanks"));
  invalidateAfterWrite();
  return ok({ thanked: true });
}

/** Relance la lecture d'une fiche bloquée ou illisible pour l'IA (sans nouvelle photo). */
export async function retryTranscriptionAction(noteId: string): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(noteId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { data: note } = await supabase
    .from("notes")
    .select("id, session_id")
    .eq("id", noteId)
    .maybeSingle();
  if (!note) return fail("not_found");
  after(async () => {
    await transcribeNote(note.id);
    await maybeGenerateCourse(note.session_id, { force: false });
  });
  return ok(undefined);
}

/** Bouton « Régénérer » : réservé à l'admin de la classe. */
export async function regenerateCourseAction(sessionId: string): Promise<ActionResult> {
  await requireUser();
  if (!RowId.safeParse(sessionId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { data: session } = await supabase
    .from("sessions")
    .select("id, group_id")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session) return fail("not_found");
  const group = await getGroup(session.group_id);
  if (!group?.isAdmin) return fail("not_group_admin");
  after(async () => {
    await maybeGenerateCourse(session.id, { force: true });
  });
  return ok(undefined);
}
