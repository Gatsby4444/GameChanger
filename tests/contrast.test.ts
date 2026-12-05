import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Contrastes WCAG AA mesurés sur les jetons réels de src/app/globals.css
// (règle du projet : jamais jugés à l'œil).

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");

function token(name: string): string {
  const match = new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  if (!match?.[1]) throw new Error(`jeton introuvable : ${name}`);
  return match[1];
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const [r, g, b] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(foreground: string, background: string): number {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a) as [
    number,
    number,
  ];
  return (light + 0.05) / (dark + 0.05);
}

const WHITE = "#ffffff";

// [texte, fond, usage]
const TEXT_PAIRS: [string, string, string][] = [
  ["ink", "bg", "texte principal"],
  ["muted", "bg", "texte secondaire"],
  ["subtle", "bg", "texte discret"],
  ["muted", "surface", "texte secondaire sur surface"],
  ["subtle", "surface", "texte discret sur surface"],
  ["muted", "surface-2", "badge neutre"],
  ["accent", "bg", "liens et accents"],
  ["accent", "accent-soft", "badge accent / points"],
  ["focus-ink", "focus-soft", "statut en focus"],
  ["warn-ink", "warn-soft", "encadré divergences"],
];

describe("contrastes WCAG AA (4,5:1 pour le texte)", () => {
  it.each(TEXT_PAIRS)("%s sur %s (%s)", (foreground, background) => {
    expect(ratio(token(foreground), token(background))).toBeGreaterThanOrEqual(4.5);
  });

  it("texte blanc sur les boutons pleins (noir et bleu)", () => {
    expect(ratio(WHITE, token("ink"))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(WHITE, token("accent"))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(WHITE, token("accent-hover"))).toBeGreaterThanOrEqual(4.5);
  });
});
