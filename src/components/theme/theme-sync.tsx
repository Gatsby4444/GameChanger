"use client";

import { useEffect } from "react";
import type { ColorMode, ColorTheme } from "@/lib/rules/themes";
import {
  applyAppearanceToPage,
  readAppearance,
  rememberAppearanceOnDevice,
} from "@/lib/theme-client";

/**
 * Le thème et le mode font foi sur le compte. Si l'appareil en montre d'autres
 * (changés sur un autre appareil), on aligne la page et les cookies sur le compte.
 */
export function ThemeSync({ theme, mode }: { theme: ColorTheme; mode: ColorMode }) {
  useEffect(() => {
    const shown = readAppearance();
    if (shown.theme === theme && shown.mode === mode) return;
    applyAppearanceToPage({ theme, mode });
    rememberAppearanceOnDevice({ theme, mode });
  }, [theme, mode]);
  return null;
}
