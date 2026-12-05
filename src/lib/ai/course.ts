import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatSessionDate } from "@/lib/rules/time";
import { noteLabel } from "@/lib/rules/sources";
import { FALLBACK, aiModel, getAnthropic } from "./client";
import { COURSE_SYSTEM, buildCourseUserMessage, type CourseNoteInput } from "./prompts";
import { CourseOutputSchema, toCoursePayload } from "./schemas";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { Json } from "@/lib/supabase/types";

export type ReadyNote = CourseNoteInput & { noteId: string };

/**
 * Fiches prêtes d'une séance, polycopié du prof en premier, étiquetées F1, F2…
 * Utilisé par la génération du cours ET par le chat (une seule lecture).
 */
export async function loadReadyNotes(sessionId: string): Promise<ReadyNote[]> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("notes")
    .select(
      "id, anonymous, student_context, created_at, author:profiles!notes_author_id_fkey(first_name), transcription:note_transcriptions!inner(status, content_md, content_kind, is_teacher_doc)",
    )
    .eq("session_id", sessionId)
    .eq("transcription.status", "ready")
    .order("created_at", { ascending: true });
  if (error) throw new Error(`load_notes_failed:${error.code}`);
  const rows = data ?? [];
  // Polycopié du prof en premier (reconnu par l'IA à la lecture), puis par ordre de dépôt.
  const ordered = [
    ...rows.filter((row) => row.transcription?.is_teacher_doc),
    ...rows.filter((row) => !row.transcription?.is_teacher_doc),
  ].filter((row) => Boolean(row.transcription?.content_md));
  return ordered.map((row, index) => {
    const content = row.transcription?.content_md ?? "";
    return {
      noteId: row.id,
      label: `F${index + 1}`,
      // Fiche anonyme : l'IA ne reçoit pas le prénom (elle pourrait le citer).
      authorName: row.anonymous ? null : (row.author?.first_name ?? "un élève"),
      isTeacherDoc: row.transcription?.is_teacher_doc ?? false,
      contentKind: row.transcription?.content_kind ?? null,
      studentContext: row.student_context,
      content,
    };
  });
}

/**
 * Génère une nouvelle version du cours IA de la séance si les règles le
 * permettent (seuil, 10 min entre deux générations, rien de nouveau) : ces
 * règles sont tenues par claim_course_generation en base. Ne lève jamais.
 */
export async function maybeGenerateCourse(
  sessionId: string,
  options: { force: boolean },
): Promise<"generated" | "skipped" | "failed"> {
  const db = createAdminClient();
  const { data: claimed, error: claimError } = await db.rpc("claim_course_generation", {
    p_session_id: sessionId,
    p_force: options.force,
  });
  if (claimError || !claimed) {
    if (claimError) console.error("[course] claim", claimError.code, claimError.message);
    return "skipped";
  }

  try {
    const { data: session } = await db
      .from("sessions")
      .select("title, session_date")
      .eq("id", sessionId)
      .single();
    if (!session) throw new Error("session_not_found");
    const notes = await loadReadyNotes(sessionId);

    const stream = getAnthropic().beta.messages.stream({
      model: aiModel(),
      max_tokens: 48_000,
      system: COURSE_SYSTEM,
      output_config: { effort: "high", format: betaZodOutputFormat(CourseOutputSchema) },
      messages: [
        {
          role: "user",
          content: buildCourseUserMessage(
            session.title,
            formatSessionDate(session.session_date),
            notes,
          ),
        },
      ],
      ...FALLBACK,
    });
    const message = await stream.finalMessage();
    if (message.stop_reason !== "end_turn")
      throw new Error(`stop_${message.stop_reason ?? "unknown"}`);
    const text = message.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join("");
    const output = CourseOutputSchema.parse(JSON.parse(text));

    const labels = new Map(notes.map((note) => [note.label, note.noteId]));
    const displays = new Map(notes.map((note) => [note.label, noteLabel(note)]));
    const payload = toCoursePayload(output, labels, displays);
    const { error: insertError } = await db.rpc("insert_ai_course", {
      p_session_id: sessionId,
      p_payload: payload as unknown as Json,
      p_note_ids: notes.map((note) => note.noteId),
      p_model: aiModel(),
    });
    if (insertError) throw new Error(`insert_failed:${insertError.code}`);
    await db.rpc("release_course_generation", { p_session_id: sessionId });
    return "generated";
  } catch (error) {
    const code = error instanceof Error ? error.message.slice(0, 120) : "unknown";
    console.error("[course] échec", sessionId, code);
    await db.rpc("release_course_generation", { p_session_id: sessionId, p_error: code });
    return "failed";
  }
}
