import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  COLOR_THEMES,
  DEFAULT_THEME,
  THEME_COOKIE,
  parseTheme,
  themeBootScript,
  type ColorTheme,
} from "./themes";

// ---------------------------------------------------------------- contrastes WCAG

/** Jetons de chaque thème, lus dans globals.css (la source des couleurs). */
function themeTokens(): Record<ColorTheme, Record<string, string>> {
  const css = readFileSync(
    fileURLToPath(new URL("../../app/globals.css", import.meta.url)),
    "utf8",
  );
  const read = (block: string) =>
    Object.fromEntries(
      [...block.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [
        m[1] ?? "",
        (m[2] ?? "").toLowerCase(),
      ]),
    );
  const base = read(/@theme\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "");
  // Toutes les règles dont le sélecteur nomme le thème, dans l'ordre du fichier.
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const out = {} as Record<ColorTheme, Record<string, string>>;
  for (const theme of COLOR_THEMES) {
    const own = rules
      .filter((rule) => (rule[1] ?? "").includes(`[data-theme="${theme}"]`))
      .map((rule) => read(rule[2] ?? ""));
    out[theme] = Object.assign({ ...base }, ...own);
  }
  return out;
}

/** Valeurs par défaut (@theme) seules, pour les comparer au bloc « lagon ». */
function defaultTokens(): Record<string, string> {
  const css = readFileSync(
    fileURLToPath(new URL("../../app/globals.css", import.meta.url)),
    "utf8",
  );
  const block = /@theme\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
  return Object.fromEntries(
    [...block.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [
      m[1] ?? "",
      (m[2] ?? "").toLowerCase(),
    ]),
  );
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

/** Texte posé sur un fond, tels que les écrans les combinent. Seuil : 4,5 (WCAG AA). */
const PAIRS: [text: string, background: string][] = [
  ["ink", "bg"],
  ["ink", "surface"],
  ["ink", "surface-2"],
  ["ink", "vivid-soft"],
  ["muted", "bg"],
  ["muted", "surface"],
  ["muted", "surface-2"],
  ["subtle", "bg"],
  ["accent", "bg"],
  ["accent", "surface"],
  ["accent", "accent-soft"],
  ["on-accent", "accent"],
  ["on-vivid", "vivid"],
  ["on-vivid", "vivid-soft"],
  ["on-reward", "reward"],
  ["focus-ink", "focus-soft"],
  ["warn-ink", "warn-soft"],
];

describe("thèmes de couleurs : contrastes", () => {
  const tokens = themeTokens();
  it("le bloc lagon répète exactement les valeurs par défaut", () => {
    const defaults = defaultTokens();
    for (const [name, value] of Object.entries(tokens.lagon)) {
      if (name in defaults) expect(value, `--color-${name}`).toBe(defaults[name]);
    }
  });
  it("chaque thème définit tous les rôles de couleur", () => {
    for (const theme of COLOR_THEMES) {
      for (const role of ["vivid", "on-vivid", "vivid-soft", "reward", "on-reward", "on-accent"]) {
        expect(tokens[theme][role], `${theme} : --color-${role}`).toBeDefined();
      }
    }
  });
  for (const theme of COLOR_THEMES) {
    for (const [text, background] of PAIRS) {
      it(`${theme} : ${text} sur ${background} ≥ 4,5`, () => {
        const fg = tokens[theme][text];
        const bg = tokens[theme][background];
        expect(fg, `jeton --color-${text} absent`).toBeDefined();
        expect(bg, `jeton --color-${background} absent`).toBeDefined();
        expect(contrast(fg ?? "", bg ?? "")).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

// ---------------------------------------------------------------- choix du thème

describe("parseTheme", () => {
  it("garde un thème connu", () => {
    for (const theme of COLOR_THEMES) expect(parseTheme(theme)).toBe(theme);
  });
  it("revient au thème par défaut sinon", () => {
    for (const value of [undefined, null, "", "bleu", "LAGON", 3, "rose;"]) {
      expect(parseTheme(value)).toBe(DEFAULT_THEME);
    }
  });
});

/** Exécute le script de démarrage avec un faux document. */
function runBoot(cookie: string) {
  const attrs: Record<string, string> = {};
  const meta = { content: "#ffffff", setAttribute: (_: string, v: string) => (meta.content = v) };
  const document = {
    cookie,
    documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) },
    querySelector: () => meta,
  };
  new Function("document", themeBootScript())(document);
  return { theme: attrs["data-theme"], statusColor: meta.content };
}

describe("themeBootScript", () => {
  it("pose le thème du cookie sur <html> et la couleur de la barre d'état", () => {
    expect(runBoot(`a=1; ${THEME_COOKIE}=rose; b=2`)).toEqual({
      theme: "rose",
      statusColor: "#fff9fb",
    });
  });
  it("sans cookie ou avec une valeur inconnue : le thème par défaut", () => {
    expect(runBoot("").theme).toBe(DEFAULT_THEME);
    expect(runBoot(`${THEME_COOKIE}=%3Cscript%3E`).theme).toBe(DEFAULT_THEME);
  });
});
