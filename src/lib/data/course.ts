import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { CoursePayloadSchema, type CoursePayload } from "@/lib/ai/schemas";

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
