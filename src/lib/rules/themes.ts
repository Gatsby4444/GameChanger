// Thèmes de couleurs du site. La liste fait foi pour la base (contrainte CHECK de
// la migration 20261206130000), le choix dans Profil et le script qui applique le
// thème avant l'affichage. Les couleurs elles-mêmes vivent dans globals.css.

export const COLOR_THEMES = ["lagon", "rose", "mix", "graphite"] as const;
export type ColorTheme = (typeof COLOR_THEMES)[number];

/** Thème d'un nouvel élève, et de la page de connexion (décision de Jay, 2026-12-06). */
export const DEFAULT_THEME: ColorTheme = "lagon";

/** Cookie qui recopie le thème du compte sur l'appareil (lu avant le premier dessin). */
export const THEME_COOKIE = "vba-theme";

export const THEME_LABELS: Record<ColorTheme, string> = {
  lagon: "Lagon",
  rose: "Rose",
  mix: "Lagon et rose",
  graphite: "Graphite",
};

/** Couleur de la barre d'état du téléphone (balise theme-color), = fond du thème. */
export const THEME_STATUS_COLORS: Record<ColorTheme, string> = {
  lagon: "#f8fffe",
  rose: "#fff9fb",
  mix: "#f8fffe",
  graphite: "#ffffff",
};

export function isColorTheme(value: unknown): value is ColorTheme {
  return typeof value === "string" && (COLOR_THEMES as readonly string[]).includes(value);
}

/** Valeur inconnue, absente ou trafiquée : le thème par défaut. */
export function parseTheme(value: unknown): ColorTheme {
  return isColorTheme(value) ? value : DEFAULT_THEME;
}

/**
 * Petit script posé dans <head> : lit le cookie et pose le thème sur <html> AVANT
 * que la page se dessine (sinon l'élève verrait passer le Lagon une fraction de
 * seconde). Même principe que la bibliothèque next-themes.
 */
export function themeBootScript(): string {
  const themes = JSON.stringify(COLOR_THEMES);
  const colors = JSON.stringify(THEME_STATUS_COLORS);
  return `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]+)/);var t=m&&decodeURIComponent(m[1]);if(${themes}.indexOf(t)<0)t=${JSON.stringify(DEFAULT_THEME)};document.documentElement.setAttribute("data-theme",t);var c=document.querySelector('meta[name="theme-color"]');if(c)c.setAttribute("content",${colors}[t]);}catch(e){}})();`;
}
