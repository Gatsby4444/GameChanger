import { z } from "zod";
import { RowId } from "@/lib/validation";
import { AI } from "@/config/app";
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
import { formatSessionDate } from "@/lib/rules/time";
import type Anthropic from "@anthropic-ai/sdk";

export const maxDuration = 120;

const Body = z.object({
  sessionId: RowId,
  question: z.string().trim().min(1).max(AI.maxQuestionChars),
});

function errorResponse(code: ErrorCode, status: number) {
  return Response.json({ code, message: ERROR_MESSAGES[code] }, { status });
}

/**
 * Chat IA sur une séance, en streaming. Ordre des vérifications : élève
 * connecté → séance visible (RLS = membre du groupe) → quota du jour (en base,
 * atomique) → réponse. Seul le serveur écrit dans ai_messages.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errorResponse("not_authenticated", 401);

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse("invalid_input", 400);
  const { sessionId, question } = parsed.data;

  const supabase = await createClient();
  const { data: session } = await supabase
    .from("sessions")
    .select("id, title, session_date, channel:channels(name)")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session) return errorResponse("not_found", 404);

  const db = createAdminClient();
  const notes = await loadReadyNotes(sessionId);
  if (notes.length === 0) return errorResponse("course_not_ready", 409);

  const dailyLimit = aiDailyQuestionLimit(AI.defaultDailyQuestions);
  const { data: history } = await db
    .from("ai_messages")
    .select("role, content")
    .eq("user_id", user.id)
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false })
    .limit(AI.historyMessages);

  const { data: messageId, error: quotaError } = await db.rpc("consume_ai_question", {
    p_user_id: user.id,
    p_session_id: sessionId,
    p_content: question,
    p_daily_limit: dailyLimit,
  });
  if (quotaError) {
    console.error("[chat] quota", quotaError.code, quotaError.message);
    return errorResponse("unknown", 500);
  }
  if (!messageId) return errorResponse("quota_exceeded", 429);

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
    await db
      .from("ai_messages")
      .insert({
        session_id: sessionId,
        user_id: user.id,
        role: "assistant",
        content: OFF_TOPIC_REPLY,
      });
    return new Response(OFF_TOPIC_REPLY, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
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
        if (answer.trim()) {
          await db.from("ai_messages").insert({
            session_id: sessionId,
            user_id: user.id,
            role: "assistant",
            content: answer.slice(0, 30_000),
          });
        }
      } catch (error) {
        console.error("[chat] échec", error instanceof Error ? error.message : "unknown");
        controller.enqueue(encoder.encode(`\n\n${ERROR_MESSAGES.ai_unavailable}`));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
