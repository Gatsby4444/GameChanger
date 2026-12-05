// Séance présélectionnée dans le formulaire « Ajouter mes notes ».
// Le jour est passé en paramètre (règle : le temps est une source).

export type SessionDefault = {
  /** Séance présélectionnée, ou `null` pour « Nouvelle séance ». */
  sessionId: string | null;
  /** Vrai si l'élève est arrivé depuis une séance précise : on ne lui suggère rien. */
  chosenByStudent: boolean;
};

/**
 * 1. la séance demandée dans l'adresse (l'élève vient de cette séance) ;
 * 2. sinon la séance du jour (la plus récente si plusieurs) ;
 * 3. sinon « Nouvelle séance ».
 * `sessions` est trié des plus récentes aux plus anciennes.
 */
export function pickDefaultSession(
  sessions: readonly { id: string; date: string }[],
  today: string,
  requestedId: string | undefined,
): SessionDefault {
  if (requestedId && sessions.some((session) => session.id === requestedId)) {
    return { sessionId: requestedId, chosenByStudent: true };
  }
  const todays = sessions.find((session) => session.date === today);
  return { sessionId: todays?.id ?? null, chosenByStudent: false };
}
