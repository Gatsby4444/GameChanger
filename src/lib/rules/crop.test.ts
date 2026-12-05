import { describe, expect, it } from "vitest";
import { MAX_CROP_ZOOM, clampCropView, cropSquare, minCropScale } from "./crop";

const portrait = { width: 1000, height: 2000 };
const frame = 300;

describe("recadrage de la photo de profil", () => {
  it("sans geste : le carré central, sur toute la largeur d'une photo en hauteur", () => {
    const view = { scale: minCropScale(portrait, frame), dx: 0, dy: 0 };
    expect(cropSquare(view, portrait, frame)).toEqual({ x: 0, y: 500, side: 1000 });
  });

  it("photo glissée vers le bas : on garde le haut de la photo, jamais au-delà du bord", () => {
    const scale = minCropScale(portrait, frame);
    expect(cropSquare({ scale, dx: 0, dy: 10_000 }, portrait, frame)).toEqual({
      x: 0,
      y: 0,
      side: 1000,
    });
  });

  it("zoom : un carré plus petit, centré sur le même point", () => {
    const scale = minCropScale(portrait, frame) * 2;
    expect(cropSquare({ scale, dx: 0, dy: 0 }, portrait, frame)).toEqual({
      x: 250,
      y: 750,
      side: 500,
    });
  });

  it("le zoom reste entre la photo entière et MAX_CROP_ZOOM fois", () => {
    const min = minCropScale(portrait, frame);
    expect(clampCropView({ scale: min / 3, dx: 0, dy: 0 }, portrait, frame).scale).toBe(min);
    expect(clampCropView({ scale: min * 50, dx: 0, dy: 0 }, portrait, frame).scale).toBe(
      min * MAX_CROP_ZOOM,
    );
  });

  it("aucun vide dans le cercle : le décalage horizontal d'une photo pleine largeur est bloqué", () => {
    const min = minCropScale(portrait, frame);
    expect(clampCropView({ scale: min, dx: 80, dy: 0 }, portrait, frame).dx).toBe(0);
  });
});
