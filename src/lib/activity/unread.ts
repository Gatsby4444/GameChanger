"use client";

import { useEffect, useSyncExternalStore } from "react";
import { markActivityReadAction, unreadActivityAction } from "@/app/actions/comments";

// Point bleu de l'onglet Accueil : le nombre d'alertes non lues de l'Activité.
// Une seule valeur, partagée par la barre d'onglets et la page d'accueil (qui
// la remet à zéro quand l'élève a vu son Activité). Lue au serveur à chaque
// changement de page, sauf sur l'Accueil, qui la gère lui-même.

let unread = 0;
const listeners = new Set<() => void>();

function setUnread(value: number) {
  if (value === unread) return;
  unread = value;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Nombre d'alertes non lues, relu à chaque nouvelle page (hors Accueil). */
export function useUnreadActivity(pathname: string): number {
  useEffect(() => {
    if (!pathname || pathname === "/") return;
    let stale = false;
    void unreadActivityAction()
      .then((count) => {
        if (!stale) setUnread(count);
      })
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [pathname]);
  return useSyncExternalStore(
    subscribe,
    () => unread,
    () => 0,
  );
}

/** L'Accueil est affiché : l'Activité passe en lu (en base), le point s'éteint. */
export function useMarkActivityRead(hasUnread: boolean): void {
  useEffect(() => {
    setUnread(0);
    if (!hasUnread) return;
    void markActivityReadAction().catch(() => undefined);
  }, [hasUnread]);
}
