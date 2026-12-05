// Recadrage de la photo de profil : l'élève fait glisser et zoome la photo
// derrière un cercle. Calcul pur (aucun accès à l'écran), testé à part.
//
// Repère : la photo est affichée centrée sur le cercle, agrandie de `scale`
// (pixels d'écran par pixel de photo), puis décalée de (`dx`, `dy`) pixels d'écran.

export type CropView = { scale: number; dx: number; dy: number };
export type CropImage = { width: number; height: number };

/** Plus petit agrandissement : la photo recouvre tout le cercle (côté `frame`). */
export function minCropScale(image: CropImage, frame: number): number {
  return frame / Math.min(image.width, image.height);
}

/** Agrandissement maximal permis (au-delà, la photo devient floue). */
export const MAX_CROP_ZOOM = 4;

/**
 * Ramène une vue dans les limites : jamais de vide dans le cercle (la photo le
 * recouvre toujours), zoom entre « photo entière » et MAX_CROP_ZOOM fois plus.
 */
export function clampCropView(view: CropView, image: CropImage, frame: number): CropView {
  const min = minCropScale(image, frame);
  const scale = Math.min(Math.max(view.scale, min), min * MAX_CROP_ZOOM);
  const maxDx = (image.width * scale - frame) / 2;
  const maxDy = (image.height * scale - frame) / 2;
  return {
    scale,
    dx: Math.min(Math.max(view.dx, -maxDx), maxDx),
    dy: Math.min(Math.max(view.dy, -maxDy), maxDy),
  };
}

/** Carré de la photo d'origine (en pixels de la photo) qui se trouve dans le cercle. */
export function cropSquare(
  view: CropView,
  image: CropImage,
  frame: number,
): { x: number; y: number; side: number } {
  const { scale, dx, dy } = clampCropView(view, image, frame);
  const side = frame / scale;
  const centerX = image.width / 2 - dx / scale;
  const centerY = image.height / 2 - dy / scale;
  return { x: centerX - side / 2, y: centerY - side / 2, side };
}
