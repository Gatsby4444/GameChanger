import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  COLOR_MODES,
  COLOR_THEMES,
  DEFAULT_MODE,
  DEFAULT_THEME,
  MODE_COOKIE,
  THEME_COOKIE,
  THEME_STATUS_COLORS,
  parseMode,
  parseTheme,
  resolveScheme,
  themeBootScript,
  type ColorTheme,
} from "./themes";

// ---------------------------------------------------------------- contrastes WCAG

const SCHEMES = ["light", "dark"] as const;
type Scheme = (typeof SCHEMES)[number];

/**
 * Jetons de chaque thème, dans chaque mode, lus dans globals.css (la source des
 * couleurs) en rejouant la cascade : valeurs par défaut, puis les règles du thème
 * clair ; en sombre, la règle commune [data-scheme="dark"], puis celles du thème.
 */
function themeTokens(): Record<Scheme, Record<ColorTheme, Record<string, string>>> & {
  /** Rôles écrits par les règles sombres de chaque thème (pas hérités du clair). */
  darkDefined: Record<ColorTheme, Set<string>>;
} {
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
  // Règles de premier niveau, dans l'ordre du fichier : [sélecteur, déclarations].
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(
    (rule) => [(rule[1] ?? "").replace(/\/\*[\s\S]*?\*\//g, "").trim(), rule[2] ?? ""] as const,
  );
  const dark = '[data-scheme="dark"]';
  const out = { light: {}, dark: {}, darkDefined: {} } as ReturnType<typeof themeTokens>;
  for (const theme of COLOR_THEMES) {
    const named = `[data-theme="${theme}"]`;
    const light = rules
      .filter(([selector]) => selector.includes(named) && !selector.includes(dark))
      .map(([, body]) => read(body));
    out.light[theme] = Object.assign({ ...base }, ...light);
    const darkOwn = rules
      .filter(
        ([selector]) => selector === dark || (selector.includes(dark) && selector.includes(named)),
      )
      .map(([, body]) => read(body));
    out.dark[theme] = Object.assign({ ...out.light[theme] }, ...darkOwn);
    out.darkDefined[theme] = new Set(darkOwn.flatMap((body) => Object.keys(body)));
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
  ["ink", "accent-soft"],
  ["muted", "bg"],
  ["muted", "surface"],
  ["muted", "surface-2"],
  ["subtle", "bg"],
  ["accent", "bg"],
  ["accent", "surface"],
  ["accent", "accent-soft"],
  ["on-accent", "accent"],
  ["on-vivid", "vivid"],
  ["on-vivid-soft", "vivid-soft"],
  ["on-reward", "reward"],
  ["focus-ink", "focus-soft"],
  ["focus-ink", "bg"],
  ["warn-ink", "warn-soft"],
  ["danger-ink", "bg"],
  ["danger-ink", "surface"],
  ["danger-ink", "danger-soft"],
  ["streak-ink", "streak-soft-from"],
  ["streak-ink", "streak-soft-to"],
  ["streak-strong", "bg"],
  ["streak-strong", "streak-soft-from"],
  ["streak-muted", "streak-soft-to"],
  ["ai-ink", "bg"],
  ["on-banner", "banner"],
];

/** Rôles que chaque thème clair redéfinit (le reste vient des valeurs par défaut). */
const THEME_ROLES = [
  "bg", "ink", "muted", "subtle", "surface", "surface-2", "line", "accent", "accent-hover",
  "accent-soft", "on-accent", "vivid", "on-vivid", "vivid-soft", "on-vivid-soft", "reward",
  "on-reward", "banner",
]; // prettier-ignore

describe("thèmes de couleurs : contrastes", () => {
  const tokens = themeTokens();
  it("le bloc lagon répète exactement les valeurs par défaut", () => {
    const defaults = defaultTokens();
    for (const [name, value] of Object.entries(tokens.light.lagon)) {
      if (name in defaults) expect(value, `--color-${name}`).toBe(defaults[name]);
    }
  });
  it("chaque thème sombre écrit tous ses rôles (aucun n'est hérité du clair par oubli)", () => {
    for (const theme of COLOR_THEMES) {
      for (const role of [
        ...THEME_ROLES,
        "focus-ink",
        "warn-ink",
        "danger-ink",
        "streak-ink",
        "ai-ink",
      ]) {
        expect(tokens.darkDefined[theme].has(role), `${theme} sombre : --color-${role}`).toBe(true);
      }
    }
  });
  for (const scheme of SCHEMES) {
    for (const theme of COLOR_THEMES) {
      for (const [text, background] of PAIRS) {
        it(`${theme} ${scheme} : ${text} sur ${background} ≥ 4,5`, () => {
          const fg = tokens[scheme][theme][text];
          const bg = tokens[scheme][theme][background];
          expect(fg, `jeton --color-${text} absent`).toBeDefined();
          expect(bg, `jeton --color-${background} absent`).toBeDefined();
          expect(contrast(fg ?? "", bg ?? "")).toBeGreaterThanOrEqual(4.5);
        });
      }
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

/** Exécute le script de démarrage avec un faux document (et un faux réglage du téléphone). */
function runBoot(cookie: string, systemDark = false) {
  const attrs: Record<string, string> = {};
  const meta = { content: "#ffffff", setAttribute: (_: string, v: string) => (meta.content = v) };
  let onSystemChange: (() => void) | null = null;
  const media = {
    matches: systemDark,
    addEventListener: (_: string, listener: () => void) => (onSystemChange = listener),
  };
  const document = {
    cookie,
    documentElement: {
      setAttribute: (k: string, v: string) => (attrs[k] = v),
      getAttribute: (k: string) => attrs[k] ?? null,
    },
    querySelector: () => meta,
    createElement: () => meta,
    head: { appendChild: () => undefined },
  };
  new Function("document", "matchMedia", themeBootScript())(document, () => media);
  const read = () => ({
    theme: attrs["data-theme"],
    mode: attrs["data-mode"],
    scheme: attrs["data-scheme"],
    statusColor: meta.content,
  });
  /** Le téléphone change de réglage pendant que la page est ouverte. */
  const systemChanges = (dark: boolean) => {
    media.matches = dark;
    onSystemChange?.();
    return read();
  };
  return { ...read(), systemChanges };
}

describe("themeBootScript", () => {
  it("crée la balise de la barre d'état si la page n'en a pas", () => {
    const created = {
      content: "",
      setAttribute: (k: string, v: string) => k === "content" && (created.content = v),
    };
    let appended = false;
    const document = {
      cookie: `${THEME_COOKIE}=rose; ${MODE_COOKIE}=dark`,
      documentElement: {
        setAttribute: () => undefined,
        getAttribute: (k: string) => (k === "data-mode" ? "dark" : "rose"),
      },
      querySelector: () => null,
      createElement: () => created,
      head: { appendChild: () => (appended = true) },
    };
    new Function("document", "matchMedia", themeBootScript())(document, undefined);
    expect([appended, created.content]).toEqual([true, THEME_STATUS_COLORS.dark.rose]);
  });
  it("pose le thème du cookie sur <html> et la couleur de la barre d'état", () => {
    const boot = runBoot(`a=1; ${THEME_COOKIE}=rose; b=2`);
    expect([boot.theme, boot.mode, boot.scheme, boot.statusColor]).toEqual([
      "rose",
      "auto",
      "light",
      "#fff9fb",
    ]);
  });
  it("sans cookie ou avec une valeur inconnue : le thème et le mode par défaut", () => {
    expect(runBoot("").theme).toBe(DEFAULT_THEME);
    expect(runBoot(`${THEME_COOKIE}=%3Cscript%3E`).theme).toBe(DEFAULT_THEME);
    expect(runBoot(`${MODE_COOKIE}=nuit`).mode).toBe(DEFAULT_MODE);
  });
  it("dit la même chose que resolveScheme pour chaque mode et chaque réglage du téléphone", () => {
    for (const mode of COLOR_MODES) {
      for (const systemDark of [false, true]) {
        const boot = runBoot(`${THEME_COOKIE}=graphite; ${MODE_COOKIE}=${mode}`, systemDark);
        const scheme = resolveScheme(mode, systemDark);
        expect(boot.scheme, `${mode}, téléphone sombre : ${systemDark}`).toBe(scheme);
        expect(boot.statusColor).toBe(THEME_STATUS_COLORS[scheme].graphite);
      }
    }
  });
  it("en Auto, suit le téléphone qui passe en sombre ; en Clair, ne bouge pas", () => {
    const auto = runBoot(`${MODE_COOKIE}=auto`);
    expect(auto.systemChanges(true).scheme).toBe("dark");
    expect(auto.systemChanges(false).scheme).toBe("light");
    const light = runBoot(`${MODE_COOKIE}=light`);
    expect(light.systemChanges(true).scheme).toBe("light");
  });
});

describe("parseMode / resolveScheme", () => {
  it("garde un mode connu, sinon Auto", () => {
    for (const mode of COLOR_MODES) expect(parseMode(mode)).toBe(mode);
    for (const value of [undefined, null, "", "nuit", "DARK"]) {
      expect(parseMode(value)).toBe(DEFAULT_MODE);
    }
  });
  it("Clair et Sombre imposent ; Auto suit le téléphone", () => {
    expect(resolveScheme("light", true)).toBe("light");
    expect(resolveScheme("dark", false)).toBe("dark");
    expect(resolveScheme("auto", true)).toBe("dark");
    expect(resolveScheme("auto", false)).toBe("light");
  });
});
