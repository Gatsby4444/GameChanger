"use client";

import { useEffect } from "react";
import { touchPresenceAction } from "@/app/actions/presence";

/** Intervalle du battement ; « connecté » = un battement il y a moins de 2 min (base). */
const BEAT_MS = 60_000;

/**
 * Posé une fois dans la coquille de l'app : tant que l'onglet est visible,
 * annonce au serveur que l'élève est là (en-tête de l'Accueil de ses camarades
 * et amis). Ne lit ni n'affiche rien.
 */
export function PresenceBeat() {
  useEffect(() => {
    const beat = () => {
      if (document.visibilityState === "visible") void touchPresenceAction().catch(() => undefined);
    };
    beat();
    const timer = window.setInterval(beat, BEAT_MS);
    document.addEventListener("visibilitychange", beat);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", beat);
    };
  }, []);
  return null;
}
