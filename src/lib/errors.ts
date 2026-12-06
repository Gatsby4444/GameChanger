// Erreurs de l'application : un code stable, et la phrase montrée à l'élève,
// écrite à UN seul endroit (ici). Jamais de message technique brut à l'écran.

export const ERROR_MESSAGES = {
  not_authenticated: "Ta session a expiré. Reconnecte-toi.",
  invalid_input: "Certaines informations ne sont pas valides. Vérifie le formulaire.",
  invalid_credentials: "Email ou mot de passe incorrect.",
  email_taken: "Un compte existe déjà avec cet email. Essaie de te connecter.",
  weak_password: "Choisis un mot de passe d'au moins 8 caractères.",
  email_not_confirmed: "Confirme ton email avec le lien reçu, puis reconnecte-toi.",
  rate_limited: "Trop d'essais d'un coup. Attends une minute et réessaie.",
  group_not_found: "Aucune classe ne correspond. Vérifie le code ou le lien.",
  not_group_member: "Tu ne fais pas partie de cette classe.",
  not_group_admin: "Seul un administrateur de la classe peut faire ça.",
  last_admin: "La classe doit garder au moins un admin : nomme d'abord quelqu'un d'autre admin.",
  invalid_page: "Cette page ne peut pas être retirée (une fiche garde au moins une page).",
  too_many_groups: "Tu as créé beaucoup de classes aujourd'hui. Réessaie demain.",
  invalid_establishment: "Indique le nom et la ville de l'établissement.",
  channel_exists: "Cette matière existe déjà (même nom et même groupe).",
  chat_not_joined: "Rejoins le chat pour y écrire.",
  quest_not_done: "Cette quête n'est pas encore terminée.",
  quest_already_claimed: "Tu as déjà ouvert ce mot plié.",
  cannot_help_self: "C'est ta propre réponse.",
  upload_failed: "L'envoi d'un fichier a échoué. Vérifie ta connexion et réessaie.",
  file_too_large: "Un fichier est trop lourd (10 Mo au plus).",
  unsupported_file: "Format non accepté : photo (JPEG, PNG, WebP) ou PDF.",
  too_many_pages: "20 pages au plus par fiche.",
  cannot_thank_own_note: "Tu ne peux pas dire merci à ta propre fiche.",
  context_refused:
    "Les précisions doivent décrire ta fiche (par exemple : « la page 2 est l'exercice corrigé au tableau »).",
  quota_exceeded: "Tu as posé toutes tes questions du jour. Reviens demain.",
  ai_unavailable: "L'IA ne répond pas pour le moment. Réessaie dans quelques minutes.",
  reformat_quota_exceeded: "Tu as utilisé toutes tes remises en forme du jour. Reviens demain.",
  reformat_changed_content:
    "L'IA n'a pas su remettre ton texte en forme sans le modifier : on garde ta version.",
  course_not_ready: "Il faut plus de fiches lisibles pour générer le cours.",
  course_too_soon: "Le cours vient d'être généré. Réessaie dans une minute.",
  focus_session_not_found: "Cette session de focus est terminée.",
  cannot_mark_own_thread: "Tu ne peux pas marquer « Utile » ta propre question.",
  cannot_fork_own_thread: "C'est déjà ta question : continue-la directement.",
  not_found: "Introuvable : la page a peut-être été supprimée.",
  invalid_handle: "Identifiant : 3 à 20 caractères, lettres sans accent, chiffres, « _ » ou « . ».",
  handle_taken: "Cet identifiant est déjà pris. Essaie une variante.",
  too_many_requests: "Tu as trop de demandes d'amis en attente. Attends qu'on te réponde.",
  network: "Pas de connexion pour l'instant. Vérifie ton réseau et réessaie.",
  unknown: "Une erreur est survenue. Réessaie.",
} as const;

export type ErrorCode = keyof typeof ERROR_MESSAGES;

export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; code: ErrorCode; message: string };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail<T = never>(code: ErrorCode): ActionResult<T> {
  return { ok: false, code, message: ERROR_MESSAGES[code] };
}

/** Codes levés par les fonctions SQL (raise exception '<code>'). */
const DATABASE_CODES = new Set<ErrorCode>([
  "not_authenticated",
  "rate_limited",
  "chat_not_joined",
  "quest_not_done",
  "quest_already_claimed",
  "cannot_help_self",
  "group_not_found",
  "not_group_member",
  "not_group_admin",
  "too_many_groups",
  "invalid_establishment",
  "cannot_thank_own_note",
  "focus_session_not_found",
  "last_admin",
  "invalid_page",
  "cannot_mark_own_thread",
  "cannot_fork_own_thread",
  "not_found",
  "too_many_requests",
]);

/**
 * Traduit une erreur renvoyée par Supabase en code de l'application.
 * Le détail technique part dans le journal serveur, jamais à l'écran.
 */
export function fromDatabaseError(
  error: { message?: string; code?: string } | null,
  context: string,
  onDuplicate: ErrorCode = "unknown",
): ErrorCode {
  const message = error?.message ?? "";
  if (DATABASE_CODES.has(message as ErrorCode)) {
    return message as ErrorCode;
  }
  if (error?.code === "23505" && onDuplicate !== "unknown") return onDuplicate;
  if (error?.code === "42501") return "not_group_member";
  console.error(`[${context}]`, error?.code, message);
  return "unknown";
}
