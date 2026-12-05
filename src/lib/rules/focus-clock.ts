// Règle « la page est ouverte » du mode focus, côté navigateur.
// Elle ne décide que de l'affichage et du moment d'arrêter : la durée qui
// compte (points, cumul de la classe) est calculée par le serveur à partir
// des heartbeats (voir focus_heartbeat en SQL).

import type { Database } from "@/lib/supabase/database.types";

export type FocusReturn = { kind: "continue" } | { kind: "ended"; endedAt: number };

/**
 * L'élève revient sur la page à `now` après l'avoir quittée à `hiddenAt`.
 * Absent plus de `awayLimitMs` : la session est terminée à l'instant du départ.
 */
export function onPageReturn(hiddenAt: number, now: number, awayLimitMs: number): FocusReturn {
  return now - hiddenAt > awayLimitMs ? { kind: "ended", endedAt: hiddenAt } : { kind: "continue" };
}

/** Une seule source pour la liste des options : l'énumération de la base. */
export type FocusVisibility = Database["public"]["Enums"]["focus_visibility"];

/**
 * Groupes où l'élève est annoncé « en focus » selon son réglage :
 * « Ma classe » = la classe choisie pour la session ; « Mes groupes » = tous ;
 * « Personne » = aucun. « contacts » = mes classes ET mes amis : les classes par
 * le temps réel (ici), les amis par l'accueil (list_people_in_focus, côté serveur).
 */
export function presenceTargets(
  visibility: FocusVisibility,
  sessionGroupId: string,
  myGroupIds: readonly string[],
): string[] {
  switch (visibility) {
    case "class":
      return [sessionGroupId];
    case "groups":
    case "contacts":
      return [...myGroupIds];
    case "nobody":
      return [];
  }
}
