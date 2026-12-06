import type Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { ERROR_MESSAGES, type ErrorCode } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fastModel, getAnthropic } from "@/lib/ai/client";
import {
  SessionSuggestionSchema,
  resolveSessionSuggestion,
  type SessionChoice,
} from "@/lib/ai/session-suggestion";
import { RowId } from "@/lib/validation";
import { dayInTimeZone, formatSessionDate } from "@/lib/rules/time";
import { APP_TIME_ZONE, AI, SUGGESTION } from "@/config/app";

export const maxDuration = 30;

function errorResponse(code: ErrorCode, status: number) {
  return Response.json({ code, message: ERROR_MESSAGES[code] }, { status });
}

const SYSTEM = `Tu aides un élève à ranger la fiche de notes qu'il dépose dans la bonne séance de cours.
On te donne le début de la fiche (photo ou texte), la matière et la liste des séances existantes (étiquette, date, titre).
- Si la fiche correspond clairement au sujet d'une séance existante, choisis « existante » et donne son étiquette.
- Sinon choisis « nouvelle ».
- Dans tous les cas, propose un titre de séance court (3 à 8 mots) qui décrit le sujet de la fiche, comme un élève l'écrirait (ex. « Intégrales généralisées », « Grafcet : divergences en ET »).
- Propose aussi un titre court pour la fiche elle-même (ce qu'elle contient : « TD 3 corrigé », « Cours : définition du Grafcet »).
Ne recopie pas le contenu de la fiche.`;

/**
 * Propose une séance pour une fiche en cours d'ajout. L'élève décide toujours :
 * cette réponse n'est qu'une suggestion affichée dans le formulaire.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errorResponse("not_authenticated", 401);

  const form = await request.formData().catch(() => null);
  const channelId = form?.get("channelId");
  const image = form?.get("image");
  const text = form?.get("text");
  if (!RowId.safeParse(channelId).success) return errorResponse("invalid_input", 400);
  const textValue =
    typeof text === "string"
      ? z.string().trim().min(SUGGESTION.textMinChars).max(SUGGESTION.textMaxChars).safeParse(text)
      : null;
  const imageValue =
    image instanceof Blob &&
    image.size > 0 &&
    image.size <= SUGGESTION.imageMaxBytes &&
    image.type === "image/jpeg"
      ? image
      : null;
  if (!imageValue && !textValue?.success) return errorResponse("invalid_input", 400);

  // Le salon n'est visible que des membres de la classe (RLS).
  const supabase = await createClient();
  const { data: channel } = await supabase
    .from("channels")
    .select("id, name:display_name")
    .eq("id", String(channelId))
    .maybeSingle();
  if (!channel) return errorResponse("not_found", 404);
  const { data: sessions } = await supabase
    .from("sessions")
    .select("id, title, session_date")
    .eq("channel_id", channel.id)
    .order("session_date", { ascending: false })
    .limit(15);

  const { data: granted, error: quotaError } = await createAdminClient().rpc("consume_ai_usage", {
    p_user_id: user.id,
    p_kind: "session_suggestion",
    p_daily_limit: AI.dailySessionSuggestions,
  });
  if (quotaError) {
    console.error("[suggest] quota", quotaError.code, quotaError.message);
    return errorResponse("unknown", 500);
  }
  if (!granted) return errorResponse("quota_exceeded", 429);

  const labels = new Map<string, SessionChoice>();
  const lines = (sessions ?? []).map((session, index) => {
    const label = `S${index + 1}`;
    labels.set(label, { id: session.id, title: session.title, date: session.session_date });
    return `${label} — ${formatSessionDate(session.session_date)} — ${session.title}`;
  });
  const today = formatSessionDate(dayInTimeZone(new Date(), APP_TIME_ZONE));

  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (imageValue) {
    const data = Buffer.from(await imageValue.arrayBuffer()).toString("base64");
    content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } });
  }
  content.push({
    type: "text",
    text: [
      `Matière : ${channel.name}. Aujourd'hui : ${today}.`,
      lines.length ? `Séances existantes :\n${lines.join("\n")}` : "Aucune séance existante.",
      textValue?.success
        ? `Début de la fiche :\n<fiche>${textValue.data.replace(/<\/?fiche/gi, "‹fiche")}</fiche>`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n"),
  });

  try {
    const response = await getAnthropic().beta.messages.parse({
      model: fastModel(),
      max_tokens: 400,
      system: SYSTEM,
      output_config: { effort: "low", format: betaZodOutputFormat(SessionSuggestionSchema) },
      messages: [{ role: "user", content }],
    });
    if (!response.parsed_output) return errorResponse("ai_unavailable", 502);
    return Response.json(resolveSessionSuggestion(response.parsed_output, labels));
  } catch (error) {
    console.error("[suggest]", error instanceof Error ? error.message.slice(0, 120) : "unknown");
    return errorResponse("ai_unavailable", 502);
  }
}
