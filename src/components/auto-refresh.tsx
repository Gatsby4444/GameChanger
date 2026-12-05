"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Recharge les données de la page à intervalle régulier tant que quelque chose
 * est en cours côté serveur (lecture d'une fiche, génération du cours).
 * S'arrête dès que `active` passe à faux, et quand l'onglet est caché.
 */
export function AutoRefresh({
  active,
  intervalMs = 8000,
}: {
  active: boolean;
  intervalMs?: number;
}) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [active, intervalMs, router]);
  return null;
}
