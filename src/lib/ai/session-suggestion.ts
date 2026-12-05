import { z } from "zod";

// Réponse du petit modèle quand il propose une séance pour une fiche en cours
// d'ajout. Les séances lui sont données sous des étiquettes S1, S2… traduites ici.

export const SessionSuggestionSchema = z.object({
  choix: z.enum(["existante", "nouvelle"]),
  seance: z.string().describe("Étiquette de la séance existante (S1, S2…), ou vide"),
  titre: z.string().describe("Titre court de séance (3 à 8 mots) décrivant le contenu de la fiche"),
});

export type SessionSuggestionOutput = z.infer<typeof SessionSuggestionSchema>;

export type SessionChoice = { id: string; title: string; date: string };

export type SessionSuggestion = { match: SessionChoice | null; suggestedTitle: string | null };

/** Ce que le formulaire propose à l'élève (il décide toujours). */
export type SuggestionOffer =
  { kind: "existing"; session: SessionChoice } | { kind: "new"; title: string } | null;

/**
 * Bandeau à afficher selon la suggestion et le choix actuel de l'élève : rien quand
 * son choix correspond déjà à la suggestion (inutile de lui proposer ce qu'il a).
 */
export function suggestionOffer(
  suggestion: SessionSuggestion | null,
  current: { sessionChoice: string; newTitle: string },
): SuggestionOffer {
  if (!suggestion) return null;
  if (suggestion.match) {
    return suggestion.match.id === current.sessionChoice
      ? null
      : { kind: "existing", session: suggestion.match };
  }
  const title = suggestion.suggestedTitle;
  if (!title) return null;
  const alreadyUsed = current.sessionChoice === "new" && current.newTitle.trim() === title;
  return alreadyUsed ? null : { kind: "new", title };
}

/** Traduit la réponse du modèle ; une étiquette inventée ne donne aucune séance. */
export function resolveSessionSuggestion(
  output: SessionSuggestionOutput,
  labels: ReadonlyMap<string, SessionChoice>,
): SessionSuggestion {
  const match =
    output.choix === "existante" ? (labels.get(output.seance.trim().toUpperCase()) ?? null) : null;
  const title = output.titre.trim().replace(/\s+/g, " ").slice(0, 120);
  return { match, suggestedTitle: title.length >= 2 ? title : null };
}
