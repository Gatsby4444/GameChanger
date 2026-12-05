import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { CoursePayloadSchema, type CoursePayload } from "@/lib/ai/schemas";
import { aiDailyQuestionLimit } from "@/lib/env";
import { AI } from "@/config/app";

export type CourseProgress = {
  readyCount: number;
  pendingCount: number;
  missing: number;
  latestVersion: number | null;
  /** La dernière génération du cours a échoué et aucune autre ne tourne. */
  generationFailed: boolean;
};

export const getCourseProgress = cache(async (sessionId: string): Promise<CourseProgress> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("session_course_progress", { p_session_id: sessionId });
  const row = data?.[0];
  return {
    readyCount: row?.ready_count ?? 0,
    pendingCount: row?.pending_count ?? 0,
    missing: row?.missing ?? 3,
    latestVersion: row?.latest_version ?? null,
    generationFailed: row?.generation_failed ?? false,
  };
});

export type Course = {
  version: number;
  notesCount: number;
  generatedAt: string;
  payload: CoursePayload;
};

export const getLatestCourse = cache(async (sessionId: string): Promise<Course | null> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("ai_courses")
    .select("version, notes_count, generated_at, payload")
    .eq("session_id", sessionId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const payload = CoursePayloadSchema.safeParse(data.payload);
  if (!payload.success) {
    console.error("[course] payload invalide", sessionId);
    return null;
  }
  return {
    version: data.version,
    notesCount: data.notes_count,
    generatedAt: data.generated_at,
    payload: payload.data,
  };
});

export type ChatMessage = { id: string; role: "user" | "assistant"; content: string };

export const getMyChat = cache(
  async (sessionId: string): Promise<{ messages: ChatMessage[]; questionsLeft: number }> => {
    const user = await requireUser();
    const supabase = await createClient();
    const limit = aiDailyQuestionLimit(AI.defaultDailyQuestions);
    const [{ data: messages }, { data: left }] = await Promise.all([
      supabase
        .from("ai_messages")
        .select("id, role, content")
        .eq("session_id", sessionId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true })
        .limit(200),
      supabase.rpc("ai_questions_left", { p_daily_limit: limit }),
    ]);
    return { messages: messages ?? [], questionsLeft: left ?? 0 };
  },
);
