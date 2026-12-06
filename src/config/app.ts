// Réglages de l'application : seul endroit où vivent ces valeurs côté TypeScript.
// Les règles qui touchent aux droits ou aux points vivent en base (voir
// supabase/migrations/) ; les valeurs reprises ici n'y servent qu'à l'affichage.

/** Fuseau de référence pour « aujourd'hui ». Même valeur que private.app_tz() en SQL. */
export const APP_TIME_ZONE = "Europe/Paris";

/** Nom de l'app (décision de Jay, 2026-12-06 : « Flows », comme la partie jeu). */
export const APP_NAME = "Flows";

/** La mascotte (personnage en laine), en plusieurs tailles, fond transparent. */
export const MASCOT_SRC = {
  128: "/mascotte/mascotte-128.webp",
  256: "/mascotte/mascotte-256.webp",
  512: "/mascotte/mascotte-512.webp",
} as const;

export const FOCUS = {
  /** Intervalle entre deux battements de cœur envoyés au serveur quand la page est visible. */
  heartbeatMs: 20_000,
  /** Au-delà de cette absence, la session est terminée à l'instant du départ. */
  awayLimitMs: 60_000,
} as const;

export const UPLOAD = {
  maxPages: 20,
  /** Taille visée après compression d'une photo. */
  maxImageMb: 2,
  maxImageWidthOrHeight: 2400,
  maxPdfBytes: 10 * 1024 * 1024,
  bucket: "notes",
  /** Miniature fabriquée à l'envoi de chaque photo (éventails du salon). */
  thumbnailMaxSide: 480,
  thumbnailMaxMb: 0.08,
} as const;

/** Photos de profil : bucket privé, carré recadré dans le navigateur. */
export const AVATAR_BUCKET = "avatars";
export const AVATAR = { side: 256, maxMb: 0.12 } as const;

/**
 * Barème de l'XP annoncé dans l'interface. La source de vérité est en base
 * (déclencheurs et fonctions des Flows) : ces chiffres ne servent qu'à l'affichage.
 */
export const XP_COPY = {
  noteReady: 15,
  thanksReceived: 2,
  focusPer5Min: 1,
  focusDailyCap: 60,
  helpfulReceived: 5,
  dailyQuest: 10,
  classQuest: 25,
} as const;

export const AI = {
  /** Questions au chat par élève et par jour (modifiable par AI_DAILY_QUESTIONS). */
  defaultDailyQuestions: 30,
  /** Taille maximale d'une question. */
  maxQuestionChars: 2000,
  /** Suggestions de séance par élève et par jour (lecture express de la 1re photo). */
  dailySessionSuggestions: 40,
  /** « Réorganiser avec l'IA » (éditeur de texte) par élève et par jour. */
  dailyTextReformats: 20,
  /** Texte le plus long que l'IA accepte de réorganiser. */
  maxReformatChars: 20_000,
  /** Messages d'historique renvoyés au modèle avec une nouvelle question. */
  historyMessages: 12,
} as const;

/** Suggestion de séance pendant l'ajout d'une fiche (lue par le formulaire ET par la route). */
export const SUGGESTION = {
  /** La suggestion part dès que le texte tapé atteint cette longueur. */
  textTriggerChars: 80,
  /** Le serveur refuse en dessous / au-delà. */
  textMinChars: 20,
  textMaxChars: 4000,
  /** Photo réduite envoyée pour la lecture express. */
  imageMaxSide: 1200,
  imageTargetMb: 1.2,
  imageMaxBytes: 1_500_000,
} as const;

/** Échange entre le navigateur et la route /api/chat. */
/** Commentaires sous une fiche. La base refuse au-delà de maxChars (contrainte). */
export const COMMENTS = {
  maxChars: 1000,
  /** La saisie grandit jusqu'à ce nombre de lignes, puis défile. */
  inputMaxLines: 6,
} as const;

/** Chat d'une matière. La base refuse au-delà de maxChars (contrainte). */
export const CHANNEL_CHAT = {
  maxChars: 2000,
  /** Messages chargés d'un coup (puis « Messages précédents »). */
  pageSize: 50,
  inputMaxLines: 6,
} as const;

export const CHAT = {
  /** En-tête de la réponse : le module dans lequel la question a été rangée. */
  threadHeader: "X-Thread-Id",
  /** Les « questions proches » se cherchent à partir de cette longueur de saisie. */
  similarMinChars: 12,
} as const;
