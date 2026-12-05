import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { aiDailyQuestionLimit } from "@/lib/env";
import { AI } from "@/config/app";

// Lecture des modules de questions. Les élèves n'ont aucun accès direct aux
// tables : tout passe par les fonctions SQL list_session_threads et
// get_thread_messages, qui appliquent la visibilité et l'anonymat.

export type ThreadSummary = {
  id: string;
  title: string | null;
  firstQuestion: string | null;
  isMine: boolean;
  /** Toujours null pour un module anonyme (la base ne le donne pas). */
  authorName: string | null;
  shared: boolean;
  anonymous: boolean;
  hidden: boolean;
  forked: boolean;
  questionCount: number;
  usefulCount: number;
  usefulByMe: boolean;
  lastActivityAt: string;
};

export type ThreadMessage = { id: string; role: "user" | "assistant"; content: string };

/** Modules lisibles d'une séance ; avec des mots, seulement ceux qui les contiennent. */
export async function listSessionThreads(
  sessionId: string,
  words?: string[],
): Promise<ThreadSummary[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_session_threads", {
    p_session_id: sessionId,
    p_words: words && words.length > 0 ? words : undefined,
  });
  if (error) {
    console.error("[threads] liste", error.code, error.message);
    return [];
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    firstQuestion: row.first_question,
    isMine: row.is_mine,
    authorName: row.author_name,
    shared: row.shared,
    anonymous: row.anonymous,
    hidden: row.hidden,
    forked: row.forked,
    questionCount: row.question_count,
    usefulCount: row.useful_count,
    usefulByMe: row.useful_by_me,
    lastActivityAt: row.last_activity_at,
  }));
}

export async function getThreadMessages(threadId: string): Promise<ThreadMessage[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_thread_messages", { p_thread_id: threadId });
  if (error) {
    console.error("[threads] messages", error.code, error.message);
    return [];
  }
  return (data ?? []).map((row) => ({ id: row.id, role: row.role, content: row.content }));
}

export const getQuestionsLeft = cache(async (): Promise<number> => {
  await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.rpc("ai_questions_left", {
    p_daily_limit: aiDailyQuestionLimit(AI.defaultDailyQuestions),
  });
  return data ?? 0;
});
