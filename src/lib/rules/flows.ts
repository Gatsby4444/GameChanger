// Flows (gamification) : présentation pure de ce que la base calcule (niveaux,
// séries, quêtes, badges). Aucune règle de gain ici : l'XP, les plafonds, les
// paliers et le tirage du mot plié sont tenus par la base.

/** Part (0 à 1) de la barre de niveau : où l'on en est entre deux paliers. */
export function levelFraction(xp: number, start: number, next: number): number {
  if (next <= start) return 1;
  return Math.min(1, Math.max(0, (xp - start) / (next - start)));
}

/** Libellé d'une quête du jour ; `null` pour une clé inconnue (quête retirée). */
export function questLabel(key: string): string | null {
  switch (key) {
    case "note":
      return "Publie une fiche lisible";
    case "focus25":
      return "25 min de focus";
    case "focus45":
      return "45 min de focus";
    case "thanks2":
      return "Dis merci à 2 fiches";
    case "comment":
      return "Commente une fiche";
    default:
      return null;
  }
}

/** Avancement affiché : les quêtes de focus se comptent en minutes. */
export function questProgressLabel(key: string, progress: number, target: number): string {
  if (key.startsWith("focus")) return `${Math.floor(progress / 60)}/${Math.floor(target / 60)} min`;
  return `${progress}/${target}`;
}

export type BadgeInfo = { name: string; hint: string; mark: string };

/** Nom, explication et marque (texte du médaillon) d'un badge ; `null` si inconnu. */
export function badgeInfo(key: string): BadgeInfo | null {
  switch (key) {
    case "first_note":
      return { name: "Première fiche", hint: "Publie ta première fiche lisible.", mark: "1" };
    case "streak_7":
      return { name: "Série de 7 jours", hint: "Travaille 7 jours d'affilée.", mark: "7" };
    case "focus_3h":
      return { name: "3 h de focus", hint: "Cumule 3 h de focus.", mark: "3h" };
    case "helpful_10":
      return { name: "10 réponses utiles", hint: "Aide tes camarades 10 fois.", mark: "10" };
    case "thanks_50":
      return { name: "50 merci reçus", hint: "Reçois 50 merci pour tes fiches.", mark: "50" };
    case "streak_30":
      return { name: "Série de 30 jours", hint: "Travaille 30 jours d'affilée.", mark: "30" };
    case "night_owl":
      return { name: "Oiseau de nuit", hint: "Un badge secret… à toi de le trouver.", mark: "?" };
    default:
      return null;
  }
}

/** Badge secret : son nom ne se montre qu'une fois gagné. */
export function isSecretBadge(key: string): boolean {
  return key === "night_owl";
}

export const RARITY_LABEL = { commun: "Commun", rare: "Rare", epique: "Épique" } as const;

/** Phrase de ce qu'un mot plié a donné. */
export function foldRewardSentence(
  kind: string,
  itemName: string | null,
  xpGained: number,
): { title: string; detail: string } {
  if (kind === "item" && itemName) return { title: itemName, detail: `+${xpGained} XP` };
  if (kind === "freeze")
    return { title: "Un gel de série", detail: `Il protège un jour raté · +${xpGained} XP` };
  return { title: `+${xpGained} XP`, detail: "Un bonus pour ta progression" };
}

/** Lettre d'un jour de la semaine (lundi = 1). */
export function weekdayLetter(isoDay: number): string {
  return ["L", "M", "M", "J", "V", "S", "D"][(isoDay - 1 + 7) % 7] ?? "";
}

/** « 12 jours » / « 1 jour ». */
export function daysLabel(count: number): string {
  return count === 1 ? "1 jour" : `${count} jours`;
}
