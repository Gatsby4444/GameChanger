// Après connexion, on ne renvoie que vers une page du site (jamais vers un
// autre domaine : « //evil.com » ou « https://… » sont refusés).
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\"))
    return fallback;
  if (next.startsWith("/login") || next.startsWith("/auth/")) return fallback;
  return next;
}
