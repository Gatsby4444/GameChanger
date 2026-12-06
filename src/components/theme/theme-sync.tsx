"use client";

import { useEffect } from "react";
import type { ColorTheme } from "@/lib/rules/themes";
import { applyThemeToPage, rememberThemeOnDevice } from "@/lib/theme-client";

/**
 * Le thème fait foi sur le compte. Si l'appareil en montre un autre (thème changé
 * sur un autre appareil), on aligne la page et le cookie sur le compte.
 */
export function ThemeSync({ theme }: { theme: ColorTheme }) {
  useEffect(() => {
    if (document.documentElement.getAttribute("data-theme") === theme) return;
    applyThemeToPage(theme);
    rememberThemeOnDevice(theme);
  }, [theme]);
  return null;
}
