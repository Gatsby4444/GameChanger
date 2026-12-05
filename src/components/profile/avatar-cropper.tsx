"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  MAX_CROP_ZOOM,
  clampCropView,
  cropSquare,
  minCropScale,
  type CropImage,
  type CropView,
} from "@/lib/rules/crop";
import { AVATAR } from "@/config/app";
import { FullScreen } from "@/components/overlay";

// Recadrer la photo de profil, comme sur WhatsApp : la photo glisse derrière un
// cercle, on zoome à deux doigts (ou avec le curseur, ou la molette sur
// ordinateur) ; « Choisir » garde exactement ce qui est dans le cercle.
// Le calcul (limites, carré gardé) vit dans src/lib/rules/crop.ts.

/** Diamètre du cercle : la largeur de l'écran moins une marge, 320 px au plus. */
function frameSize(): number {
  return Math.min(window.innerWidth - 48, 320);
}

export function AvatarCropper({
  source,
  onCancel,
  onDone,
}: {
  /** Photo déjà remise à l'endroit (orientation du téléphone). */
  source: Blob;
  onCancel: () => void;
  onDone: (square: Blob) => void;
}) {
  const [url] = useState(() => URL.createObjectURL(source));
  const [frame] = useState(frameSize);
  const [image, setImage] = useState<CropImage | null>(null);
  const [view, setView] = useState<CropView>({ scale: 1, dx: 0, dy: 0 });
  const [saving, setSaving] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  /** Doigts posés sur la photo (position actuelle de chacun). */
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const update = (next: (current: CropView) => CropView) => {
    if (!image) return;
    setView((current) => clampCropView(next(current), image, frame));
  };

  const onPointerDown = (event: ReactPointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  };
  const onPointerMove = (event: ReactPointerEvent) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const points = [...pointers.current.values()];
    const current = { x: event.clientX, y: event.clientY };
    if (points.length === 1) {
      update((v) => ({
        ...v,
        dx: v.dx + current.x - previous.x,
        dy: v.dy + current.y - previous.y,
      }));
    } else {
      // Deux doigts : l'écart entre eux règle le zoom (autour du centre du cercle).
      const other = [...pointers.current.entries()].find(([id]) => id !== event.pointerId)?.[1];
      if (other) {
        const before = Math.hypot(previous.x - other.x, previous.y - other.y);
        const after = Math.hypot(current.x - other.x, current.y - other.y);
        if (before > 0) update((v) => zoomed(v, after / before));
      }
    }
    pointers.current.set(event.pointerId, current);
  };
  const onPointerUp = (event: ReactPointerEvent) => {
    pointers.current.delete(event.pointerId);
  };

  const choose = async () => {
    const element = imgRef.current;
    if (!image || !element) return;
    setSaving(true);
    const { x, y, side } = cropSquare(view, image, frame);
    const canvas = document.createElement("canvas");
    canvas.width = AVATAR.side;
    canvas.height = AVATAR.side;
    const context = canvas.getContext("2d");
    if (!context) {
      setSaving(false);
      return;
    }
    context.drawImage(element, x, y, side, side, 0, 0, AVATAR.side, AVATAR.side);
    canvas.toBlob(
      (blob) => {
        setSaving(false);
        if (blob) onDone(blob);
      },
      "image/jpeg",
      0.85,
    );
  };

  const min = image ? minCropScale(image, frame) : 1;
  return (
    <FullScreen label="Recadrer ta photo" onClose={onCancel} tone="dark">
      <p className="shrink-0 px-4 pt-4 text-center text-[15px] font-semibold">Recadrer ta photo</p>
      <p className="shrink-0 px-4 pt-1 text-center text-[13px] text-white/70">
        Fais glisser la photo, zoome à deux doigts.
      </p>
      <div
        className="relative min-h-0 flex-1 touch-none overflow-hidden select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(event) => update((v) => zoomed(v, event.deltaY < 0 ? 1.08 : 1 / 1.08))}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- photo locale, pas encore envoyée */}
        <img
          ref={imgRef}
          src={url}
          alt="Ta photo"
          draggable={false}
          onLoad={(event) => {
            const loaded = {
              width: event.currentTarget.naturalWidth,
              height: event.currentTarget.naturalHeight,
            };
            setImage(loaded);
            setView({ scale: minCropScale(loaded, frame), dx: 0, dy: 0 });
          }}
          className="absolute top-1/2 left-1/2 max-w-none origin-center"
          style={
            image
              ? {
                  width: image.width,
                  height: image.height,
                  transform: `translate(-50%, -50%) translate(${view.dx}px, ${view.dy}px) scale(${view.scale})`,
                }
              : { opacity: 0 }
          }
        />
        {/* Le cercle : tout ce qui est autour est assombri. */}
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.6)]"
          style={{ width: frame, height: frame }}
        />
      </div>
      <div className="shrink-0 px-6 pt-3">
        <label className="flex items-center gap-3 text-[13px] text-white/70">
          Zoom
          <input
            type="range"
            min={min}
            max={min * MAX_CROP_ZOOM}
            step={min / 50}
            value={view.scale}
            disabled={!image}
            onChange={(event) => {
              const scale = Number(event.target.value);
              update((v) => ({ ...v, scale }));
            }}
            className="min-h-11 flex-1 accent-white [color-scheme:dark]"
          />
        </label>
      </div>
      <div className="grid shrink-0 grid-cols-2 gap-3 px-4 pt-2 pb-[calc(0.75rem+var(--sheet-bottom))]">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-12 rounded-md bg-white/15 text-[15px] font-medium text-white hover:bg-white/25"
        >
          Annuler
        </button>
        <button
          type="button"
          disabled={!image || saving}
          onClick={() => void choose()}
          className="min-h-12 rounded-md bg-white text-[15px] font-semibold text-black disabled:opacity-60"
        >
          Choisir
        </button>
      </div>
    </FullScreen>
  );
}

/** Zoom de `factor`, en gardant le même point de la photo au centre du cercle. */
function zoomed(view: CropView, factor: number): CropView {
  return { scale: view.scale * factor, dx: view.dx * factor, dy: view.dy * factor };
}
