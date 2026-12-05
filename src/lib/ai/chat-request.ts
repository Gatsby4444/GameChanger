import { CHAT } from "@/config/app";
import { ERROR_MESSAGES } from "@/lib/errors";

// Côté navigateur : pose une question à l'IA (route /api/chat) et reçoit la
// réponse au fil de l'eau. Le serveur range la question dans un module et dit
// lequel par l'en-tête CHAT.threadHeader, dès le début de la réponse.

export type AskInput = {
  sessionId: string;
  /** null = nouvelle question, donc nouveau module. */
  threadId: string | null;
  question: string;
  shared: boolean;
  anonymous: boolean;
};

export type AskResult = { ok: true; threadId: string } | { ok: false; message: string };

export async function askQuestion(
  input: AskInput,
  handlers: { onThread: (threadId: string) => void; onText: (answerSoFar: string) => void },
): Promise<AskResult> {
  let response: Response;
  try {
    response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    return { ok: false, message: ERROR_MESSAGES.ai_unavailable };
  }
  const threadId = response.headers.get(CHAT.threadHeader);
  if (!response.ok || !response.body || !threadId) {
    const body = (await response.json().catch(() => null)) as { message?: unknown } | null;
    return {
      ok: false,
      message: typeof body?.message === "string" ? body.message : ERROR_MESSAGES.ai_unavailable,
    };
  }
  handlers.onThread(threadId);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let answer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      answer += decoder.decode(value, { stream: true });
      handlers.onText(answer);
    }
  } catch {
    // Connexion coupée en cours de réponse : la question est enregistrée, la
    // réponse partielle reste affichée ; le module se relira à la réouverture.
    handlers.onText(`${answer}\n\n${ERROR_MESSAGES.ai_unavailable}`);
  }
  return { ok: true, threadId };
}
