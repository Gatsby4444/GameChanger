import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { createAdminClient } from "@/lib/supabase/admin";
import { UPLOAD } from "@/config/app";
import { classifyTranscription } from "@/lib/rules/transcription";
import { FALLBACK, aiModel, getAnthropic } from "./client";
import { TRANSCRIPTION_SYSTEM } from "./prompts";
import {
  TranscriptionOutputSchema,
  ficheTitle,
  isTeacherDocument,
  mainContentKind,
  type TranscriptionOutput,
} from "./transcription-output";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";

type ImageMediaType = "image/jpeg" | "image/png" | "image/webp";
type Page =
  | { kind: "image"; mediaType: ImageMediaType; data: string; bytes: number }
  | { kind: "pdf"; data: string; bytes: number };

/** Taille maximale (octets bruts) envoyée en une requête : la limite de l'API est 32 Mo encodés. */
const MAX_BYTES_PER_REQUEST = 15 * 1024 * 1024;
const MAX_IMAGES_PER_REQUEST = 10;

function mediaTypeOf(path: string, blobType: string): ImageMediaType | "application/pdf" | null {
  const type = blobType || "";
  if (type === "application/pdf" || path.endsWith(".pdf")) return "application/pdf";
  if (type === "image/png" || path.endsWith(".png")) return "image/png";
  if (type === "image/webp" || path.endsWith(".webp")) return "image/webp";
  if (type === "image/jpeg" || /\.jpe?g$/.test(path)) return "image/jpeg";
  return null;
}

/** Regroupe les pages en lots qui respectent les limites d'une requête. */
function batchPages(pages: Page[]): Page[][] {
  const batches: Page[][] = [];
  let current: Page[] = [];
  let bytes = 0;
  for (const page of pages) {
    const full =
      current.length >= MAX_IMAGES_PER_REQUEST || bytes + page.bytes > MAX_BYTES_PER_REQUEST;
    if (current.length > 0 && full) {
      batches.push(current);
      current = [];
      bytes = 0;
    }
    current.push(page);
    bytes += page.bytes;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

async function transcribeBatch(
  batch: Page[],
  firstPage: number,
  totalPages: number,
): Promise<TranscriptionOutput> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = batch.map((page) =>
    page.kind === "pdf"
      ? {
          type: "document",
          source: { type: "base64", media_type: "application/pdf", data: page.data },
        }
      : { type: "image", source: { type: "base64", media_type: page.mediaType, data: page.data } },
  );
  const range =
    batch.length === 1 && batch[0]?.kind === "pdf"
      ? "ce document PDF"
      : `les pages ${firstPage} à ${firstPage + batch.length - 1} (sur ${totalPages})`;
  content.push({
    type: "text",
    text: `Transcris ${range}. Numérote les pages à partir de ${firstPage}.`,
  });

  const stream = getAnthropic().beta.messages.stream({
    model: aiModel(),
    max_tokens: 32_000,
    system: TRANSCRIPTION_SYSTEM,
    output_config: { effort: "medium", format: betaZodOutputFormat(TranscriptionOutputSchema) },
    messages: [{ role: "user", content }],
    ...FALLBACK,
  });
  const message = await stream.finalMessage();
  if (message.stop_reason === "refusal") {
    throw new Error("refusal");
  }
  if (message.stop_reason !== "end_turn")
    throw new Error(`stop_${message.stop_reason ?? "unknown"}`);
  const text = message.content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("");
  return TranscriptionOutputSchema.parse(JSON.parse(text));
}

/**
 * Lit une fiche photo / PDF avec l'IA et range le résultat dans
 * note_transcriptions. Sans effet si la fiche est déjà lue ou en cours de
 * lecture (verrou claim_transcription). Ne lève jamais : un échec est enregistré.
 */
export async function transcribeNote(noteId: string): Promise<void> {
  const db = createAdminClient();
  const { data: claimed, error: claimError } = await db.rpc("claim_transcription", {
    p_note_id: noteId,
  });
  if (claimError || !claimed) {
    if (claimError) console.error("[transcribe] claim", claimError.code, claimError.message);
    return;
  }

  const { data: note } = await db
    .from("notes")
    .select("id, source, storage_paths")
    .eq("id", noteId)
    .maybeSingle();
  if (!note || note.source === "text") return;

  try {
    const pages: Page[] = [];
    for (const path of note.storage_paths) {
      const { data: blob, error } = await db.storage.from(UPLOAD.bucket).download(path);
      if (error || !blob) throw new Error(`download_failed`);
      const type = mediaTypeOf(path, blob.type);
      if (!type) throw new Error("unsupported_file");
      const buffer = Buffer.from(await blob.arrayBuffer());
      const data = buffer.toString("base64");
      pages.push(
        type === "application/pdf"
          ? { kind: "pdf", data, bytes: buffer.length }
          : { kind: "image", mediaType: type, data, bytes: buffer.length },
      );
    }

    const parts: TranscriptionOutput[] = [];
    let firstPage = 1;
    for (const batch of batchPages(pages)) {
      parts.push(await transcribeBatch(batch, firstPage, pages.length));
      firstPage += batch.length;
    }
    const markdown = parts.map((part) => part.texte.trim()).join("\n\n");
    const status = classifyTranscription(markdown);

    await db
      .from("note_transcriptions")
      .update({
        status,
        content_md: status === "ready" ? markdown : null,
        content_kind: status === "ready" ? mainContentKind(parts) : null,
        is_teacher_doc: status === "ready" && isTeacherDocument(parts),
        title: status === "ready" ? ficheTitle(parts) : null,
        model: aiModel(),
        error_code: status === "ready" ? null : "unreadable",
        updated_at: new Date().toISOString(),
      })
      .eq("note_id", noteId);
  } catch (error) {
    const code = error instanceof Error ? error.message.slice(0, 60) : "unknown";
    console.error("[transcribe] échec", noteId, code);
    await db
      .from("note_transcriptions")
      .update({ status: "failed", error_code: code, updated_at: new Date().toISOString() })
      .eq("note_id", noteId);
  }
}
