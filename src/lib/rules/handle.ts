// Identifiant @ d'un élève : minuscules, chiffres, « _ » et « . », 3 à 20
// caractères, commençant par une lettre ou un chiffre. Même règle qu'en base
// (contrainte profiles_handle_format) : ici, seulement pour répondre vite à l'écran.

import { foldForSearch } from "./threads";

const HANDLE = /^[a-z0-9][a-z0-9_.]{2,19}$/;

/** « @Chloé_4821 » → « chloe_4821 » ; null si ce n'est pas un identifiant valable. */
export function normalizeHandle(input: string): string | null {
  const value = foldForSearch(input.trim().replace(/^@+/, ""));
  return HANDLE.test(value) ? value : null;
}

/** Adresse à partager pour être ajouté en ami. */
export function friendLinkPath(handle: string): string {
  return `/ami/${encodeURIComponent(handle)}`;
}
