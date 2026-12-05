import imageCompression from "browser-image-compression";
import { z } from "zod";
import { SUGGESTION } from "@/config/app";
import type { SessionSuggestion } from "@/lib/ai/session-suggestion";

// Côté navigateur : demande au serveur une séance pour la fiche en cours d'ajout.
// Une suggestion n'est qu'une aide : tout échec (réseau, quota, IA) donne `null`,
// et le formulaire reste tel quel.

const ResponseSchema = z.object({
  match: z.object({ id: z.string(), title: z.string(), date: z.string() }).nullable(),
  suggestedTitle: z.string().nullable(),
  noteTitle: z.string().nullable(),
});

export type SuggestionInput = { channelId: string } & (
  { kind: "photo"; file: File } | { kind: "text"; text: string }
);

/** Version réduite de la 1re photo : assez pour reconnaître le sujet, légère à envoyer. */
async function smallJpeg(file: File): Promise<Blob | null> {
  if (!file.type.startsWith("image/")) return null;
  try {
    const blob = await imageCompression(file, {
      maxSizeMB: SUGGESTION.imageTargetMb,
      maxWidthOrHeight: SUGGESTION.imageMaxSide,
      useWebWorker: true,
      fileType: "image/jpeg",
      initialQuality: 0.8,
    });
    return blob.size <= SUGGESTION.imageMaxBytes ? blob : null;
  } catch {
    return null;
  }
}

export async function requestSessionSuggestion(
  input: SuggestionInput,
): Promise<SessionSuggestion | null> {
  const form = new FormData();
  form.set("channelId", input.channelId);
  if (input.kind === "photo") {
    const image = await smallJpeg(input.file);
    if (!image) return null;
    form.set("image", image, "page-1.jpg");
  } else {
    form.set("text", input.text.trim().slice(0, SUGGESTION.textMaxChars));
  }
  try {
    const response = await fetch("/api/notes/suggest", { method: "POST", body: form });
    if (!response.ok) return null;
    const parsed = ResponseSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
