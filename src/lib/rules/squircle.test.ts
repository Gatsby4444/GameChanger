import { describe, expect, it } from "vitest";
import { squirclePath } from "./squircle";

function pointsOf(path: string): [number, number][] {
  return path
    .replace(/[MZ]/g, "")
    .split("L")
    .map((pair) => pair.trim().split(/\s+/).map(Number) as [number, number]);
}

describe("squircle", () => {
  it("reste dans la boîte et touche les quatre bords", () => {
    const pts = pointsOf(squirclePath(200, 48, 18));
    const xs = pts.map(([x]) => x);
    const ys = pts.map(([, y]) => y);
    expect(Math.min(...xs)).toBe(0);
    expect(Math.max(...xs)).toBe(200);
    expect(Math.min(...ys)).toBe(0);
    expect(Math.max(...ys)).toBe(48);
  });
  it("tourne dans un seul sens, sans aller-retour (pas de forme en nœud papillon)", () => {
    const pts = pointsOf(squirclePath(120, 60, 20));
    let area = 0;
    for (let i = 0; i < pts.length; i += 1) {
      const [x1, y1] = pts[i] ?? [0, 0];
      const [x2, y2] = pts[(i + 1) % pts.length] ?? [0, 0];
      area += x1 * y2 - x2 * y1;
    }
    // Aire d'un squircle : entre celle du rectangle arrondi (cercle) et celle du rectangle.
    const surface = Math.abs(area) / 2;
    expect(surface).toBeLessThan(120 * 60);
    expect(surface).toBeGreaterThan(120 * 60 - (4 - Math.PI) * 20 * 20);
  });
  it("coins bornés à la moitié du plus petit côté (pilule)", () => {
    const pts = pointsOf(squirclePath(100, 40, 999));
    expect(Math.max(...pts.map(([, y]) => y))).toBe(40);
    expect(pts.every(([x]) => x >= 0 && x <= 100)).toBe(true);
  });
  it("décalage vers l'intérieur pour un contour", () => {
    const pts = pointsOf(squirclePath(100, 50, 16, 1));
    expect(Math.min(...pts.map(([x]) => x))).toBe(1);
    expect(Math.max(...pts.map(([x]) => x))).toBe(99);
  });
  it("taille nulle : pas de chemin", () => {
    expect(squirclePath(0, 40, 10)).toBe("");
  });
});
