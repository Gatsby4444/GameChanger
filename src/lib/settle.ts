import { fail, type ActionResult } from "@/lib/errors";

/**
 * Attend une action serveur appelée depuis le navigateur. Si la requête
 * n'aboutit pas (plus de réseau, page quittée), l'action LÈVE une erreur au
 * lieu de renvoyer un résultat : sans ce filet, le bouton resterait en
 * chargement et l'erreur ne serait rattrapée nulle part.
 */
export async function settle<T>(action: Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await action;
  } catch {
    return fail("network");
  }
}
