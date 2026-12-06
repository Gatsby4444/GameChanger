// Côté navigateur : appliquer un thème à la page et le recopier sur l'appareil.
import { THEME_COOKIE, THEME_STATUS_COLORS, type ColorTheme } from "@/lib/rules/themes";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Pose le thème sur toute la page (et la barre d'état du téléphone). */
export function applyThemeToPage(theme: ColorTheme): void {
  document.documentElement.setAttribute("data-theme", theme);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", THEME_STATUS_COLORS[theme]);
}

/** Recopie le thème du compte dans le cookie lu au prochain chargement. */
export function rememberThemeOnDevice(theme: ColorTheme): void {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${ONE_YEAR}; samesite=lax${secure}`;
}
