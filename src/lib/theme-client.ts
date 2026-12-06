// Côté navigateur : l'apparence de la page (thème de couleurs + mode clair /
// sombre). La source de vérité DANS la page, ce sont les attributs de <html>
// (data-theme, data-mode, data-scheme) posés par themeBootScript : on les lit,
// on les écrit, et les composants s'y abonnent (useAppearance).
import {
  MODE_COOKIE,
  THEME_COOKIE,
  THEME_STATUS_COLORS,
  parseMode,
  parseTheme,
  resolveScheme,
  type ColorMode,
  type ColorScheme,
  type ColorTheme,
} from "@/lib/rules/themes";

const ONE_YEAR = 60 * 60 * 24 * 365;

export type Appearance = { theme: ColorTheme; mode: ColorMode };

/** Le téléphone (ou l'ordinateur) est-il réglé en sombre ? */
export function systemIsDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/** Ce que la page montre en ce moment. */
export function readAppearance(): Appearance & { scheme: ColorScheme } {
  const html = document.documentElement;
  const theme = parseTheme(html.getAttribute("data-theme"));
  const mode = parseMode(html.getAttribute("data-mode"));
  return { theme, mode, scheme: resolveScheme(mode, systemIsDark()) };
}

/** Pose le thème et le mode sur toute la page (et la barre d'état du téléphone). */
export function applyAppearanceToPage({ theme, mode }: Appearance): void {
  const html = document.documentElement;
  const scheme = resolveScheme(mode, systemIsDark());
  html.setAttribute("data-theme", theme);
  html.setAttribute("data-mode", mode);
  html.setAttribute("data-scheme", scheme);
  // Balise créée par themeBootScript ; recréée si elle manque (même règle).
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    document.head.appendChild(meta);
  }
  meta.setAttribute("content", THEME_STATUS_COLORS[scheme][theme]);
}

/** Recopie l'apparence du compte dans les cookies lus au prochain chargement. */
export function rememberAppearanceOnDevice({ theme, mode }: Appearance): void {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  const options = `; path=/; max-age=${ONE_YEAR}; samesite=lax${secure}`;
  document.cookie = `${THEME_COOKIE}=${theme}${options}`;
  document.cookie = `${MODE_COOKIE}=${mode}${options}`;
}

/** Point de départ de la vague : le centre de l'élément touché, en pixels d'écran. */
export type WaveOrigin = { x: number; y: number };

export function waveOriginOf(element: Element): WaveOrigin {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/**
 * Change l'apparence avec une vague : la nouvelle page s'étend en cercle depuis
 * le bouton touché et recouvre l'ancienne. API View Transitions du navigateur :
 * il photographie la page avant, applique le changement, puis anime l'image
 * nouvelle par-dessus l'ancienne. Sans cette API (ancien navigateur) ou si le
 * téléphone demande moins d'animations, le changement est immédiat.
 */
export function changeWithWave(change: () => void, origin: WaveOrigin | null): void {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!origin || reduce || typeof document.startViewTransition !== "function") {
    change();
    return;
  }
  const html = document.documentElement;
  // La classe limite le réglage des images (globals.css) à CETTE transition.
  html.classList.add("appearance-wave");
  const transition = document.startViewTransition(change);
  const { x, y } = origin;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  transition.ready
    .then(() => {
      html.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: 650,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    // Transition annulée (autre changement juste après) : le changement est déjà fait.
    .catch(() => undefined);
  void transition.finished.finally(() => html.classList.remove("appearance-wave"));
}
