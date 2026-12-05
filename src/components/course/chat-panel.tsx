"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/data/course";
import { AI } from "@/config/app";
import { Markdown } from "@/components/markdown-client";
import { Button, Notice, Spinner, cx, inputClass } from "@/components/ui";
import { IconSend } from "@/components/icons";

/**
 * Questions à l'IA sur la séance. La réponse arrive en continu (streaming) ;
 * l'historique est privé à l'élève et le quota du jour est tenu par le serveur.
 */
export function ChatPanel({
  sessionId,
  initialMessages,
  initialQuestionsLeft,
  available,
}: {
  sessionId: string;
  initialMessages: ChatMessage[];
  initialQuestionsLeft: number;
  available: boolean;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [questionsLeft, setQuestionsLeft] = useState(initialQuestionsLeft);
  const [question, setQuestion] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const ask = async () => {
    const text = question.trim();
    if (!text || streaming) return;
    setError(null);
    setQuestion("");
    setStreaming(true);
    const answerId = `answer-${Date.now()}`;
    setMessages((previous) => [
      ...previous,
      { id: `q-${Date.now()}`, role: "user", content: text },
      { id: answerId, role: "assistant", content: "" },
    ]);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, question: text }),
      });
      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(
          body?.message ?? "L'IA ne répond pas pour le moment. Réessaie dans quelques minutes.",
        );
      }
      setQuestionsLeft((left) => Math.max(0, left - 1));
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setMessages((previous) =>
          previous.map((message) =>
            message.id === answerId ? { ...message, content: answer } : message,
          ),
        );
      }
    } catch (caught) {
      setMessages((previous) => previous.filter((message) => message.id !== answerId));
      setError(caught instanceof Error ? caught.message : "Erreur inconnue.");
      setQuestion(text);
    } finally {
      setStreaming(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Questions à l&apos;IA</h2>
        <span className="text-muted text-[13px]">
          {questionsLeft} question{questionsLeft > 1 ? "s" : ""} restante
          {questionsLeft > 1 ? "s" : ""} aujourd&apos;hui
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        {messages.length === 0 ? (
          <p className="text-muted text-sm">
            Pose une question sur cette séance. L&apos;IA répond uniquement à partir des notes de ta
            classe et cite ses sources.
          </p>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={cx(
                "max-w-[92%] rounded-lg px-3.5 py-2.5",
                message.role === "user" ? "bg-ink self-end text-white" : "bg-surface self-start",
              )}
            >
              {message.role === "user" ? (
                <p className="text-[15px] whitespace-pre-wrap">{message.content}</p>
              ) : message.content ? (
                <Markdown>{message.content}</Markdown>
              ) : (
                <Spinner className="text-subtle" />
              )}
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>
      {error ? <Notice>{error}</Notice> : null}
      {available ? (
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void ask();
          }}
        >
          <label htmlFor="chat-question" className="sr-only">
            Ta question
          </label>
          <textarea
            id="chat-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void ask();
              }
            }}
            rows={1}
            maxLength={AI.maxQuestionChars}
            placeholder="Ex. : c'est quoi le critère de Riemann ?"
            className={cx(inputClass, "max-h-40 min-h-12 resize-none py-3")}
            disabled={questionsLeft === 0}
          />
          <Button
            type="submit"
            aria-label="Envoyer"
            className="min-h-12 min-w-12"
            disabled={streaming || !question.trim() || questionsLeft === 0}
          >
            {streaming ? <Spinner /> : <IconSend size={18} />}
          </Button>
        </form>
      ) : (
        <p className="text-muted text-sm">
          Le chat s&apos;ouvre dès qu&apos;une fiche de la séance est lisible.
        </p>
      )}
    </div>
  );
}
