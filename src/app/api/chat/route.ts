import { after } from "next/server";
import { z } from "zod";
import { RowId } from "@/lib/validation";
import { AI, CHAT } from "@/config/app";
import { getCurrentUser } from "@/lib/auth";
import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { aiDailyQuestionLimit } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { FALLBACK, aiModel, getAnthropic } from "@/lib/ai/client";
import { CHAT_SYSTEM, buildChatContext } from "@/lib/ai/prompts";
import { loadReadyNotes } from "@/lib/ai/course";
import { guardQuestion } from "@/lib/ai/guard";
import { OFF_TOPIC_REPLY } from "@/lib/ai/prompts";
import { CoursePayloadSchema, courseToMarkdown } from "@/lib/ai/schemas";
import { maybeRetitleThread } from "@/lib/ai/thread-title";
import { formatSessionDate } from "@/lib/rules/time";
import type Anthropic from "@anthropic-ai/sdk";

export const maxDuration = 120;

const Body = z.object({
  sessionId: RowId,
  /** Absent = nouvelle question, donc nouveau module. */
  threadId: RowId.nullish(),
  question: z.string().trim().min(1).max(AI.maxQuestionChars),
  /** Réglages d'un NOUVEAU module (ignorés pour un module existant). */
  shared: z.boolean().default(true),
  anonymous: z.boolean().default(false),
});

function errorResponse(code: ErrorCode, status: number) {
  return Response.json({ code, message: ERROR_MESSAGES[code] }, { status });
}

/**
 * Question à l'IA sur une séance, réponse en streaming. Ordre des vérifications :
 * élève connecté → séance visible (RLS = membre de la classe) → module à lui et
 * quota du jour (en base, atomique) → réponse. Seul le serveur écrit les messages.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errorResponse("not_authenticated", 401);

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse("invalid_input", 400);
  const { sessionId, question, shared, anonymous } = parsed.data;

  const supabase = await createClient();
  const { data: session } = await supabase
    .from("sessions")
    .select("id, title, session_date, channel:channels(name:display_name)")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session) return errorResponse("not_found", 404);

  const db = createAdminClient();
  const notes = await loadReadyNotes(sessionId);
  if (notes.length === 0) return errorResponse("course_not_ready", 409);

  const { data: consumed, error: quotaError } = await db.rpc("consume_ai_question", {
    p_user_id: user.id,
    p_session_id: sessionId,
    p_content: question,
    p_daily_limit: aiDailyQuestionLimit(AI.defaultDailyQuestions),
    p_shared: shared,
    p_anonymous: anonymous,
    p_thread_id: parsed.data.threadId ?? undefined,
  });
  if (quotaError) {
    if (quotaError.message === "not_found") return errorResponse("not_found", 404);
    console.error("[chat] quota", quotaError.code, quotaError.message);
    return errorResponse("unknown", 500);
  }
  const granted = consumed?.[0];
  if (!granted) return errorResponse("quota_exceeded", 429);
  const threadId = granted.thread_id;

  // Historique du module (copies comprises), sans la question qu'on vient d'enregistrer.
  const { data: history } = await db
    .from("ai_messages")
    .select("id, role, content")
    .eq("thread_id", threadId)
    .neq("id", granted.message_id)
    .order("created_at", { ascending: false })
    .limit(AI.historyMessages);

  const headers = {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    [CHAT.threadHeader]: threadId,
  };
  const saveAnswer = (content: string) =>
    db.from("ai_messages").insert({
      thread_id: threadId,
      session_id: sessionId,
      user_id: user.id,
      role: "assistant",
      content: content.slice(0, 30_000),
    });

  // Garde-fou : une question sans rapport avec le cours reçoit une réponse fixe,
  // sans envoyer les fiches au grand modèle. Elle compte quand même dans le quota
  // (décision de Jay), sinon on pourrait la répéter sans limite.
  const previousQuestion =
    (history ?? []).find((message) => message.role === "user")?.content ?? null;
  const verdict = await guardQuestion({
    question,
    sessionTitle: session.title,
    channelName: session.channel?.name ?? "",
    previousQuestion,
  });
  if (verdict === "refused") {
    await saveAnswer(OFF_TOPIC_REPLY);
    after(() => maybeRetitleThread(threadId));
    return new Response(OFF_TOPIC_REPLY, { headers });
  }

  const { data: course } = await db
    .from("ai_courses")
    .select("payload")
    .eq("session_id", sessionId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const coursePayload = course ? CoursePayloadSchema.safeParse(course.payload) : null;

  const context = buildChatContext({
    sessionTitle: session.title,
    sessionDate: formatSessionDate(session.session_date),
    courseMarkdown: coursePayload?.success ? courseToMarkdown(coursePayload.data) : null,
    notes,
  });

  // L'historique arrive du plus récent au plus ancien : on le remet dans l'ordre
  // et on s'assure qu'il commence par une question.
  const past: Anthropic.Beta.BetaMessageParam[] = (history ?? [])
    .slice()
    .reverse()
    .map((message) => ({ role: message.role, content: message.content }));
  while (past.length > 0 && past[0]?.role !== "user") past.shift();

  // Le titre se calcule une fois la réponse enregistrée (après la fin du flux).
  let answerSaved: () => void = () => undefined;
  const saved = new Promise<void>((resolve) => {
    answerSaved = resolve;
  });
  after(async () => {
    await saved;
    await maybeRetitleThread(threadId);
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let answer = "";
      try {
        const stream = getAnthropic().beta.messages.stream({
          model: aiModel(),
          max_tokens: 8_000,
          output_config: { effort: "low" },
          system: [
            { type: "text", text: CHAT_SYSTEM },
            // Le contexte de la séance change rarement : mis en cache entre deux questions.
            { type: "text", text: context, cache_control: { type: "ephemeral" } },
          ],
          messages: [...past, { role: "user", content: question }],
          ...FALLBACK,
        });
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            answer += event.delta.text;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal" && answer.length === 0) {
          answer = "Je ne peux pas répondre à cette question.";
          controller.enqueue(encoder.encode(answer));
        }
        if (answer.trim()) await saveAnswer(answer);
      } catch (error) {
        console.error("[chat] échec", error instanceof Error ? error.message : "unknown");
        controller.enqueue(encoder.encode(`\n\n${ERROR_MESSAGES.ai_unavailable}`));
      } finally {
        answerSaved();
        controller.close();
      }
    },
  });

  return new Response(body, { headers });
}
