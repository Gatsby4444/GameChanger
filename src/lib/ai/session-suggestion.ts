import { z } from "zod";

// Réponse du petit modèle quand il propose une séance pour une fiche en cours
// d'ajout. Les séances lui sont données sous des étiquettes S1, S2… traduites ici.

export const SessionSuggestionSchema = z.object({
  choix: z.enum(["existante", "nouvelle"]),
  seance: z.string().describe("Étiquette de la séance existante (S1, S2…), ou vide"),
  titre: z.string().describe("Titre court de séance (3 à 8 mots) décrivant le contenu de la fiche"),
  fiche: z.string().describe("Titre court (3 à 8 mots) de la fiche elle-même, ou vide"),
});

export type SessionSuggestionOutput = z.infer<typeof SessionSuggestionSchema>;

export type SessionChoice = { id: string; title: string; date: string };

export type SessionSuggestion = {
  match: SessionChoice | null;
  /** Titre proposé pour une NOUVELLE séance. */
  suggestedTitle: string | null;
  /** Titre proposé pour la fiche (pré-rempli, modifiable). */
  noteTitle: string | null;
};

function cleanTitle(text: string): string | null {
  const title = text.trim().replace(/\s+/g, " ").slice(0, 120);
  return title.length >= 2 ? title : null;
}

/** Traduit la réponse du modèle ; une étiquette inventée ne donne aucune séance. */
export function resolveSessionSuggestion(
  output: SessionSuggestionOutput,
  labels: ReadonlyMap<string, SessionChoice>,
): SessionSuggestion {
  const match =
    output.choix === "existante" ? (labels.get(output.seance.trim().toUpperCase()) ?? null) : null;
  return { match, suggestedTitle: cleanTitle(output.titre), noteTitle: cleanTitle(output.fiche) };
}
