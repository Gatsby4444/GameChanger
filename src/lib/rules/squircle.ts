// Forme « squircle » (coins continus façon iOS) : chaque coin est un quart de
// superellipse |x|^n + |y|^n = 1, qui part en douceur du bord droit au lieu de
// l'arc de cercle d'un border-radius. Même principe que figma-squircle et
// @squircle-js/react : le chemin est calculé à la taille réelle de l'élément (les
// coins ne se déforment pas quand le bouton s'allonge).

/** Exposant de la superellipse : 2 = cercle, 4 = coins continus bien visibles. */
export const SQUIRCLE_EXPONENT = 4;

const STEPS = 14;

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Chemin SVG d'un squircle de `width` × `height`, coins de taille `radius`
 * (bornée à la moitié du plus petit côté), décalé de `inset` vers l'intérieur
 * (pour qu'un contour de cette épaisseur ×2 ne déborde pas).
 */
export function squirclePath(
  width: number,
  height: number,
  radius: number,
  inset = 0,
  exponent = SQUIRCLE_EXPONENT,
): string {
  const w = Math.max(0, width - 2 * inset);
  const h = Math.max(0, height - 2 * inset);
  if (w === 0 || h === 0) return "";
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  const power = 2 / exponent;
  // Coins dans le sens des aiguilles d'une montre : centre et sens de chaque quart.
  const corners: [cx: number, cy: number, sx: number, sy: number, from: number][] = [
    [w - r, r, 1, -1, Math.PI / 2], // haut droite
    [w - r, h - r, 1, 1, 0], // bas droite
    [r, h - r, -1, 1, Math.PI / 2], // bas gauche
    [r, r, -1, -1, 0], // haut gauche
  ];
  const points: string[] = [];
  for (const [cx, cy, sx, sy, from] of corners) {
    for (let step = 0; step <= STEPS; step += 1) {
      // Sens de parcours : de l'arête précédente vers la suivante.
      const t = (step / STEPS) * (Math.PI / 2);
      const angle = from === 0 ? t : Math.PI / 2 - t;
      const x = cx + sx * r * Math.cos(angle) ** power;
      const y = cy + sy * r * Math.sin(angle) ** power;
      points.push(`${round(x + inset)} ${round(y + inset)}`);
    }
  }
  return `M ${points.join(" L ")} Z`;
}
