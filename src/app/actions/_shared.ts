import "server-only";
import { revalidatePath } from "next/cache";

/**
 * Après toute écriture : les écrans qui lisent ces données se recalculent.
 * L'invalidation appartient à l'écriture (règle CLAUDE.md), jamais à l'écran.
 * Volontairement large en V1 : aucune donnée n'est mise en cache côté serveur.
 */
export function invalidateAfterWrite(): void {
  revalidatePath("/", "layout");
}
