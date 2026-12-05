"use client";

import { useEffect, useRef, useState } from "react";
import { saveFiles, type DownloadItem } from "@/lib/files/save";
import { FullScreen } from "@/components/overlay";
import { Spinner, cx } from "@/components/ui";
import {
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconDownload,
  IconSearch,
  IconTrash,
} from "@/components/icons";

// Visionneuse plein écran des pages photo d'une fiche (fond noir).

/** Bouton rond sur fond noir (classes propres, sans surcharger celles du thème clair : ERREURS I6). */
const darkIconButton =
  "flex size-11 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/10 disabled:opacity-60";

/** Agrandissement d'une page zoomée (largeur de la photo par rapport à l'écran). */
const ZOOM = 2.5;
const DOUBLE_TAP_MS = 300;
/** Pages téléchargées en pleine taille autour de la page affichée (avant / après). */
const LOAD_AROUND = 1;

/** Une page : la photo à télécharger, et sa miniature déjà chargée par la fiche. */
export type ViewerImage = DownloadItem & { previewUrl?: string };

/**
 * Visionneuse plein écran : glisser pour changer de page, zoomer DANS la photo
 * (deux touchers rapides ou la loupe), télécharger la page affichée.
 *
 * Trois causes de photo « coupée » sont supprimées ici :
 * - une photo encore en téléchargement (environ 1 Mo) que Safari dessine à moitié :
 *   le haut de la page, puis du noir. La miniature s'affiche d'abord, la photo
 *   n'apparaît qu'une fois reçue en entier, et seules la page affichée et ses
 *   voisines se téléchargent (pas les 7 d'un coup) ;
 * - la page entière zoomée à deux doigts (elle le restait jusqu'au rechargement) :
 *   le pincement est bloqué sur la visionneuse, le zoom se fait dans la photo ;
 * - un changement de taille d'écran (téléphone tourné) qui laissait le défilement
 *   entre deux pages : la visionneuse se recale sur la page affichée.
 */
export function PhotoViewer({
  images,
  zipName,
  start,
  onClose,
  caption,
  onRemovePage,
}: {
  images: ViewerImage[];
  zipName: string;
  start: number;
  onClose: () => void;
  /** Sous les photos : « Fiche de Charles », « Fiche anonyme ». */
  caption?: string;
  /** Auteur ou admin : retirer la page affichée (fiche de plusieurs pages). */
  onRemovePage?: (index: number) => Promise<boolean>;
}) {
  const track = useRef<HTMLDivElement>(null);
  const indexRef = useRef(start);
  /** Largeur pour laquelle `indexRef` est juste : un défilement à une autre largeur est ignoré. */
  const widthRef = useRef(0);
  const lastTap = useRef(0);
  const [index, setIndex] = useState(start);
  const [zoomed, setZoomed] = useState(false);
  const [saving, setSaving] = useState<"one" | "all" | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  /** Pages déjà demandées en pleine taille : on ne les retélécharge pas en revenant. */
  const [requested, setRequested] = useState<ReadonlySet<number>>(() => around(start));
  const [loaded, setLoaded] = useState<ReadonlySet<number>>(() => new Set());
  const [failed, setFailed] = useState<ReadonlySet<number>>(() => new Set());

  const showPage = (next: number) => {
    setIndex(next);
    setZoomed(false);
    setRequested((previous) => {
      const wanted = [...around(next)].filter((page) => !previous.has(page));
      return wanted.length === 0 ? previous : new Set([...previous, ...wanted]);
    });
  };

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    widthRef.current = element.clientWidth;
    element.scrollTo({ left: start * element.clientWidth });
    // Taille de l'écran changée (téléphone tourné) : on reste sur la même page,
    // alignée. Le navigateur envoie un défilement calculé à l'ANCIENNE largeur
    // avant ce rappel : il est ignoré (voir onScroll), sinon on sautait de page.
    const observer = new ResizeObserver(() => {
      widthRef.current = element.clientWidth;
      element.scrollTo({ left: indexRef.current * element.clientWidth });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [start]);

  const goTo = (next: number) => {
    const element = track.current;
    if (!element) return;
    setZoomed(false);
    element.scrollTo({ left: next * element.clientWidth, behavior: "smooth" });
  };
  const current = images[index];

  const toggleZoom = () => setZoomed((value) => !value);
  const onTap = () => {
    const now = Date.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      toggleZoom();
    } else lastTap.current = now;
  };

  const save = async (which: "one" | "all") => {
    const list = which === "one" ? (current ? [current] : []) : images;
    setSaving(which);
    await saveFiles(list, zipName);
    setSaving(null);
  };

  return (
    <FullScreen label="Photos de la fiche" onClose={onClose} tone="dark">
      <div className="flex h-14 shrink-0 items-center gap-1 px-1.5">
        <button type="button" aria-label="Fermer" onClick={onClose} className={darkIconButton}>
          <IconClose size={22} />
        </button>
        <p className="min-w-0 flex-1 px-1 text-center text-[15px] font-medium tabular-nums">
          {images.length > 1 ? `Page ${index + 1} / ${images.length}` : ""}
        </p>
        <button
          type="button"
          aria-label={zoomed ? "Revenir à la page entière" : "Agrandir la photo"}
          aria-pressed={zoomed}
          onClick={toggleZoom}
          className={darkIconButton}
        >
          <IconSearch size={22} />
        </button>
        <button
          type="button"
          aria-label="Télécharger cette page"
          onClick={() => void save("one")}
          disabled={saving !== null}
          className={darkIconButton}
        >
          {saving === "one" ? <Spinner /> : <IconDownload size={22} />}
        </button>
        {onRemovePage && images.length > 1 ? (
          <button
            type="button"
            aria-label="Retirer cette page de la fiche"
            onClick={() => setConfirmRemove(true)}
            className={darkIconButton}
          >
            <IconTrash size={20} />
          </button>
        ) : null}
      </div>
      {confirmRemove && onRemovePage ? (
        <div className="mx-3 mb-2 flex items-center gap-2 rounded-xl bg-white/10 p-2 pl-3 text-sm">
          <span className="flex-1">Retirer la page {index + 1} de la fiche ?</span>
          <button
            type="button"
            onClick={() => setConfirmRemove(false)}
            className="min-h-11 rounded-lg px-3 text-white hover:bg-white/10"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={removing}
            onClick={async () => {
              setRemoving(true);
              const done = await onRemovePage(index);
              setRemoving(false);
              setConfirmRemove(false);
              if (done) onClose();
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-3 font-medium text-black disabled:opacity-60"
          >
            {removing ? <Spinner /> : null}
            Retirer
          </button>
        </div>
      ) : null}

      <div className="relative min-h-0 flex-1">
        <div
          ref={track}
          onScroll={(event) => {
            const element = event.currentTarget;
            if (element.clientWidth !== widthRef.current) return;
            const next = Math.round(element.scrollLeft / Math.max(1, element.clientWidth));
            indexRef.current = next;
            if (next !== index) showPage(next);
          }}
          // Glisser seulement à l'horizontale : pas de pincement qui zoomerait toute la page.
          style={{ touchAction: zoomed ? "pan-x pan-y" : "pan-x" }}
          className={cx(
            "absolute inset-0 flex snap-x snap-mandatory [scrollbar-width:none] overflow-y-hidden",
            zoomed ? "overflow-x-hidden" : "overflow-x-auto",
          )}
        >
          {images.map((image, position) =>
            zoomed && position === index && loaded.has(position) ? (
              <div
                key={`${image.url}#zoom`}
                className="relative h-full w-full shrink-0 snap-center overflow-auto"
                style={{ touchAction: "pan-x pan-y" }}
                onClick={onTap}
                ref={(element) => {
                  // Le zoom s'ouvre centré sur la photo.
                  if (element && element.dataset.centered !== "1") {
                    element.dataset.centered = "1";
                    element.scrollLeft = (element.scrollWidth - element.clientWidth) / 2;
                    element.scrollTop = (element.scrollHeight - element.clientHeight) / 2;
                  }
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire du stockage privé */}
                <img
                  src={image.url}
                  alt={`Page ${position + 1}, agrandie`}
                  style={{ width: `${ZOOM * 100}%`, maxWidth: "none" }}
                  className="h-auto"
                />
              </div>
            ) : (
              <div
                key={image.url}
                className="relative h-full w-full shrink-0 snap-center"
                onClick={onTap}
              >
                {/* La photo occupe la case par ses bords (pas de hauteur en %, mal calculée par Safari). */}
                {image.previewUrl && !loaded.has(position) ? (
                  // eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire du stockage privé
                  <img
                    src={image.previewUrl}
                    alt=""
                    aria-hidden
                    className="absolute inset-2 size-[calc(100%-1rem)] object-contain"
                  />
                ) : null}
                {requested.has(position) ? (
                  // eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire du stockage privé
                  <img
                    src={image.url}
                    alt={`Page ${position + 1}`}
                    // La page regardée passe avant ses voisines et les téléchargements de fond.
                    fetchPriority={position === index ? "high" : "auto"}
                    onLoad={() => setLoaded((previous) => new Set(previous).add(position))}
                    onError={() => setFailed((previous) => new Set(previous).add(position))}
                    // Invisible tant qu'elle n'est pas reçue en entier : jamais de page à moitié dessinée.
                    className={cx(
                      "absolute inset-2 size-[calc(100%-1rem)] object-contain transition-opacity duration-200",
                      loaded.has(position) ? "opacity-100" : "opacity-0",
                    )}
                  />
                ) : null}
                {!loaded.has(position) ? (
                  <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
                    <span className="inline-flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-[13px] text-white">
                      {failed.has(position) ? (
                        "Photo indisponible. Ferme et rouvre la fiche."
                      ) : (
                        <>
                          <Spinner />
                          Chargement de la photo…
                        </>
                      )}
                    </span>
                  </div>
                ) : null}
              </div>
            ),
          )}
        </div>
        {index > 0 ? (
          <button
            type="button"
            aria-label="Page précédente"
            onClick={() => goTo(index - 1)}
            className="absolute top-1/2 left-2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 lg:flex"
          >
            <IconChevronLeft size={22} />
          </button>
        ) : null}
        {index < images.length - 1 ? (
          <button
            type="button"
            aria-label="Page suivante"
            onClick={() => goTo(index + 1)}
            className="absolute top-1/2 right-2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 lg:flex"
          >
            <IconChevronRight size={22} />
          </button>
        ) : null}
      </div>

      {caption ? (
        <p className="shrink-0 pt-2 text-center text-[13px] text-white/75">{caption}</p>
      ) : null}
      {images.length > 1 ? (
        <div className="flex shrink-0 justify-center px-4 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => void save("all")}
            disabled={saving !== null}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/15 px-5 text-[15px] font-medium text-white hover:bg-white/25 disabled:opacity-60"
          >
            {saving === "all" ? <Spinner /> : <IconDownload size={18} />}
            Tout télécharger ({images.length})
          </button>
        </div>
      ) : null}
    </FullScreen>
  );
}

/** Pages à télécharger quand la page `index` est affichée. */
function around(index: number): Set<number> {
  const pages = new Set<number>();
  for (let offset = -LOAD_AROUND; offset <= LOAD_AROUND; offset++) {
    if (index + offset >= 0) pages.add(index + offset);
  }
  return pages;
}
