// Code d'invitation : 6 caractères sans les ambigus 0/O/1/I, affiché XXX-XXX.
// La base fait foi (private.normalize_invite_code) ; ces fonctions servent à
// l'affichage et à guider la saisie.

export const INVITE_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** « abc-def », « ABC DEF » → « ABCDEF ». */
export function normalizeInviteCode(input: string): string {
  return input.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

export function isValidInviteCode(input: string): boolean {
  const code = normalizeInviteCode(input);
  return code.length === 6 && [...code].every((char) => INVITE_CODE_ALPHABET.includes(char));
}

/** « ABCDEF » → « ABC-DEF ». */
export function formatInviteCode(code: string): string {
  const normalized = normalizeInviteCode(code);
  return normalized.length === 6 ? `${normalized.slice(0, 3)}-${normalized.slice(3)}` : normalized;
}

/** Saisie en cours : « abcd » → « ABC-D », sans dépasser 6 caractères. */
export function formatInviteCodeInput(input: string): string {
  const normalized = normalizeInviteCode(input).slice(0, 6);
  return normalized.length > 3 ? `${normalized.slice(0, 3)}-${normalized.slice(3)}` : normalized;
}
