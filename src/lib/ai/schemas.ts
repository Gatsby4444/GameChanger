import { z } from "zod";

// Forme du cours IA renvoyé par le modèle (sortie JSON structurée), puis
// stockée dans ai_courses.payload. Les fiches y sont désignées par des
// étiquettes courtes (F1, F2…) que le serveur traduit en identifiants réels.

const SourceRef = z.object({
  note: z.string().describe("Étiquette de la fiche, par exemple F2"),
  pages: z.array(z.number().int()).describe("Pages de la fiche utilisées ; vide si non paginée"),
});

export const CourseOutputSchema = z.object({
  title: z.string().describe("Titre du cours tel que fait en classe"),
  outline: z.array(z.string()).describe("Plan : titres des sections, dans l'ordre"),
  sections: z.array(
    z.object({
      heading: z.string(),
      content_md: z.string().describe("Contenu Markdown, formules LaTeX entre $ ou $$"),
      sources: z.array(SourceRef),
    }),
  ),
  divergences: z.array(
    z.object({
      topic: z.string().describe("Sur quoi les fiches ne disent pas la même chose"),
      versions: z.array(
        z.object({
          text: z.string(),
          notes: z.array(z.string()).describe("Étiquettes des fiches qui donnent cette version"),
        }),
      ),
    }),
  ),
  complement_md: z
    .string()
    .nullable()
    .describe("Complément utile HORS cours, ou null. Jamais mélangé au cours."),
});

export type CourseOutput = z.infer<typeof CourseOutputSchema>;

/** Ce qui est stocké en base et affiché : étiquettes remplacées par les identifiants de fiches. */
export const CoursePayloadSchema = z.object({
  title: z.string(),
  outline: z.array(z.string()),
  sections: z.array(
    z.object({
      heading: z.string(),
      content_md: z.string(),
      sources: z.array(z.object({ note_id: z.string(), pages: z.array(z.number().int()) })),
    }),
  ),
  divergences: z.array(
    z.object({
      topic: z.string(),
      versions: z.array(z.object({ text: z.string(), note_ids: z.array(z.string()) })),
    }),
  ),
  complement_md: z.string().nullable(),
});

export type CoursePayload = z.infer<typeof CoursePayloadSchema>;

/**
 * Filet de sécurité : si le modèle a quand même écrit une étiquette (« F3 ») dans un
 * texte, on la remplace par ce qu'un élève comprend (« fiche de Sami »).
 */
export function replaceNoteLabels(
  text: string,
  labelToDisplay: ReadonlyMap<string, string>,
): string {
  return text.replace(
    /\b(F\d{1,3})\b/g,
    (match, label: string) => labelToDisplay.get(label) ?? match,
  );
}

/**
 * Traduit les étiquettes F1, F2… en identifiants (sources) et en libellés lisibles
 * (textes) ; ignore toute étiquette inventée.
 */
export function toCoursePayload(
  output: CourseOutput,
  labelToNoteId: ReadonlyMap<string, string>,
  labelToDisplay: ReadonlyMap<string, string> = new Map(),
): CoursePayload {
  const resolve = (label: string) => labelToNoteId.get(label.trim().toUpperCase());
  const clean = (text: string) => replaceNoteLabels(text, labelToDisplay);
  return {
    title: clean(output.title),
    outline: output.outline.map(clean),
    sections: output.sections.map((section) => ({
      heading: clean(section.heading),
      content_md: clean(section.content_md),
      sources: section.sources.flatMap((ref) => {
        const noteId = resolve(ref.note);
        return noteId
          ? [{ note_id: noteId, pages: ref.pages.filter((page) => page >= 1 && page <= 50) }]
          : [];
      }),
    })),
    divergences: output.divergences
      .map((divergence) => ({
        topic: clean(divergence.topic),
        versions: divergence.versions.map((version) => ({
          text: clean(version.text),
          note_ids: version.notes.flatMap((label) => {
            const noteId = resolve(label);
            return noteId ? [noteId] : [];
          }),
        })),
      }))
      .filter((divergence) => divergence.versions.length >= 2),
    complement_md:
      output.complement_md && output.complement_md.trim() ? clean(output.complement_md) : null,
  };
}

/** Cours en Markdown simple (pour le contexte du chat). */
export function courseToMarkdown(payload: CoursePayload): string {
  const sections = payload.sections.map(
    (section) => `## ${section.heading}\n\n${section.content_md}`,
  );
  const divergences = payload.divergences.map(
    (divergence) =>
      `- Divergence sur « ${divergence.topic} » : ${divergence.versions.map((version) => version.text).join(" / ")}`,
  );
  return [
    `# ${payload.title}`,
    ...sections,
    divergences.length ? `## Divergences\n\n${divergences.join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}
