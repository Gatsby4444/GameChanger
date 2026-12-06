"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { setColorModeAction, setColorThemeAction } from "@/app/actions/auth";
import { settle } from "@/lib/settle";
import {
  resolveScheme,
  type ColorMode,
  type ColorScheme,
  type ColorTheme,
} from "@/lib/rules/themes";
import {
  applyAppearanceToPage,
  changeWithWave,
  readAppearance,
  systemIsDark,
  type Appearance,
  type WaveOrigin,
} from "@/lib/theme-client";

type Snapshot = Appearance & { scheme: ColorScheme };

// Une seule lecture par changement : useSyncExternalStore exige le même objet
// tant que rien n'a changé (sinon il redessine en boucle).
let cached: Snapshot | null = null;
let cachedKey = "";

function snapshot(): Snapshot {
  const next = readAppearance();
  const key = `${next.theme}|${next.mode}|${next.scheme}`;
  if (key !== cachedKey || !cached) {
    cached = next;
    cachedKey = key;
  }
  return cached;
}

/** Prévient quand <html> change d'apparence, ou quand le téléphone passe en sombre. */
function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-mode", "data-scheme"],
  });
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", onChange);
  };
}

/** L'apparence que montre la page ; null pendant le rendu serveur (inconnue). */
export function useAppearance(): Snapshot | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

/**
 * Changer le thème ou le mode : la page change tout de suite (avec la vague si
 * `origin` est donné), puis le compte l'enregistre. Si le serveur refuse, la page
 * revient à l'apparence d'avant et `error` dit pourquoi.
 */
export function useChangeAppearance() {
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const change = (next: { theme: ColorTheme } | { mode: ColorMode }, origin: WaveOrigin | null) => {
    const { theme, mode, scheme } = readAppearance();
    const previous: Appearance = { theme, mode };
    const target: Appearance = { ...previous, ...next };
    if (target.theme === previous.theme && target.mode === previous.mode) return;
    setError(null);
    // Rien ne change à l'œil (ex. « Auto » alors que le téléphone est déjà en
    // clair) : pas de vague.
    const sameLook =
      target.theme === theme && resolveScheme(target.mode, systemIsDark()) === scheme;
    changeWithWave(() => applyAppearanceToPage(target), sameLook ? null : origin);
    startTransition(async () => {
      const result = await settle(
        "mode" in next ? setColorModeAction(next.mode) : setColorThemeAction(next.theme),
      );
      if (!result.ok) {
        applyAppearanceToPage(previous);
        setError(result.message);
      }
    });
  };

  return { change, error };
}
