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

/**
 * Mode d'affichage, indépendant de la couleur (décision de Jay, 2026-12-06) :
 * « auto » suit le réglage du téléphone, sinon clair ou sombre imposé. La liste
 * fait foi pour la base (contrainte CHECK de la migration 20261206170000).
 */
export const COLOR_MODES = ["auto", "light", "dark"] as const;
export type ColorMode = (typeof COLOR_MODES)[number];
export const DEFAULT_MODE: ColorMode = "auto";
export const MODE_COOKIE = "flows-mode";

export const MODE_LABELS: Record<ColorMode, string> = {
  auto: "Auto",
  light: "Clair",
  dark: "Sombre",
};

/** Ce que la page affiche réellement : clair ou sombre. */
export type ColorScheme = "light" | "dark";

/** Le mode choisi, et si le téléphone est réglé en sombre → ce qu'on affiche. */
export function resolveScheme(mode: ColorMode, systemDark: boolean): ColorScheme {
  if (mode === "auto") return systemDark ? "dark" : "light";
  return mode;
}

/** Couleur de la barre d'état du téléphone (balise theme-color), = fond du thème. */
export const THEME_STATUS_COLORS: Record<ColorScheme, Record<ColorTheme, string>> = {
  light: { lagon: "#f8fffe", rose: "#fff9fb", mix: "#f8fffe", graphite: "#ffffff" },
  dark: { lagon: "#061615", rose: "#1a0a12", mix: "#061615", graphite: "#0f0f0f" },
};

export function isColorTheme(value: unknown): value is ColorTheme {
  return typeof value === "string" && (COLOR_THEMES as readonly string[]).includes(value);
}

/** Valeur inconnue, absente ou trafiquée : le thème par défaut. */
export function parseTheme(value: unknown): ColorTheme {
  return isColorTheme(value) ? value : DEFAULT_THEME;
}

export function isColorMode(value: unknown): value is ColorMode {
  return typeof value === "string" && (COLOR_MODES as readonly string[]).includes(value);
}

export function parseMode(value: unknown): ColorMode {
  return isColorMode(value) ? value : DEFAULT_MODE;
}

/**
 * Petit script posé dans <head> : lit les cookies et pose sur <html>, AVANT que la
 * page se dessine (sinon l'élève verrait passer le Lagon clair une fraction de
 * seconde), le thème (data-theme), le mode choisi (data-mode) et ce qu'on affiche
 * (data-scheme). Même principe que la bibliothèque next-themes.
 * En mode « auto », il suit ensuite le téléphone quand celui-ci passe en sombre
 * (le soir) sans recharger : il relit data-mode et data-theme à ce moment-là,
 * puisque l'élève a pu les changer entre-temps.
 * Il crée aussi la balise theme-color (couleur de la barre d'état) et en est le
 * seul auteur avec applyAppearanceToPage : Next ne la rend pas (voir layout.tsx).
 * La règle de resolveScheme est réécrite ici (le script tourne avant le code de
 * l'app) ; les tests de themes.test.ts vérifient que les deux disent la même chose.
 */
export function themeBootScript(): string {
  const themes = JSON.stringify(COLOR_THEMES);
  const modes = JSON.stringify(COLOR_MODES);
  const colors = JSON.stringify(THEME_STATUS_COLORS);
  return `(function(){try{var d=document,h=d.documentElement;function k(n){var m=d.cookie.match(new RegExp("(?:^|; )"+n+"=([^;]+)"));return m&&decodeURIComponent(m[1]);}var t=k(${JSON.stringify(THEME_COOKIE)});if(${themes}.indexOf(t)<0)t=${JSON.stringify(DEFAULT_THEME)};var o=k(${JSON.stringify(MODE_COOKIE)});if(${modes}.indexOf(o)<0)o=${JSON.stringify(DEFAULT_MODE)};var q=typeof matchMedia==="function"?matchMedia("(prefers-color-scheme: dark)"):null;function a(){var mo=h.getAttribute("data-mode"),th=h.getAttribute("data-theme");var s=mo==="auto"?(q&&q.matches?"dark":"light"):mo;h.setAttribute("data-scheme",s);var c=d.querySelector('meta[name="theme-color"]');if(!c){c=d.createElement("meta");c.setAttribute("name","theme-color");d.head.appendChild(c);}c.setAttribute("content",${colors}[s][th]);}h.setAttribute("data-theme",t);h.setAttribute("data-mode",o);a();if(q&&q.addEventListener)q.addEventListener("change",function(){if(h.getAttribute("data-mode")==="auto")a();});}catch(e){}})();`;
}
