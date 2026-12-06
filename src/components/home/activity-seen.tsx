"use client";

import { useMarkActivityRead } from "@/lib/activity/unread";

/** Posé sur l'Accueil : l'élève a vu son Activité. N'affiche rien. */
export function ActivitySeen({ hasUnread }: { hasUnread: boolean }) {
  useMarkActivityRead(hasUnread);
  return null;
}
