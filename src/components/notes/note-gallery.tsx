"use client";

import { useEffect, useRef, useState } from "react";
import { prefetchFile, saveFiles, type DownloadItem } from "@/lib/files/save";
import { noteFileName } from "@/lib/rules/files";
import { FullScreen, useOverlay } from "@/components/overlay";
import { Button, Notice, Spinner, cx } from "@/components/ui";
import {
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconDownload,
  IconFile,
} from "@/components/icons";
import { RemovePageButton } from "./remove-page-button";

// Les pages d'une fiche : vignettes, visionneuse plein écran (glisser d'une page
// à l'autre), enregistrement d'une page ou de toute la fiche d'un coup.

const VIEWER = "photos";

/** Bouton rond sur fond noir (classes propres, sans surcharger celles du thème clair : ERREURS I6). */
const darkIconButton =
  "flex size-11 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/10 disabled:opacity-60";

type GalleryFile = { url: string; isPdf: boolean };

export function NoteGallery({
  noteId,
  files,
  baseName,
  canEdit,
}: {
  noteId: string;
  files: GalleryFile[];
  /** Début du nom des fichiers téléchargés (« fiche-charles-sed »). */
  baseName: string;
  canEdit: boolean;
}) {
  const { open, show, hide, params } = useOverlay(VIEWER);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const items: DownloadItem[] = files.map((file, index) => ({
    url: file.url,
    name: noteFileName(baseName, index + 1, files.length, file.isPdf ? "pdf" : "jpg"),
  }));
  const images = files.filter((file) => !file.isPdf);
  const imageItems = items.filter((_, index) => !files[index]?.isPdf);

  const saveAll = async () => {
    setSaving(true);
    setError(null);
    const result = await saveFiles(items, `${baseName}.zip`);
    setSaving(false);
    if (result === "failed")
      setError("Le téléchargement a échoué. Vérifie ta connexion et réessaie.");
  };

  if (files.length === 0) return null;
  const requested = Number(params.get("page") ?? 1);

  return (
    <div className="flex flex-col gap-3">
      <div className="-mx-4 flex [scrollbar-width:thin] gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0">
        {files.map((file, index) =>
          file.isPdf ? (
            <a
              key={file.url}
              href={file.url}
              target="_blank"
              rel="noreferrer"
              className="border-line flex min-h-12 shrink-0 items-center gap-2 self-start rounded-md border px-4 text-[15px]"
            >
              <IconFile size={18} />
              Ouvrir le PDF
            </a>
          ) : (
            <div key={file.url} className="flex shrink-0 flex-col gap-1">
              <Thumbnail
                item={items[index] ?? { url: file.url, name: "" }}
                label={`Page ${index + 1}`}
                onOpen={() => show({ page: String(index + 1) })}
              />
              {canEdit && files.length > 1 ? (
                <RemovePageButton noteId={noteId} page={index + 1} />
              ) : null}
            </div>
          ),
        )}
      </div>
      <Button
        variant="secondary"
        className="self-start"
        pending={saving}
        onClick={() => void saveAll()}
      >
        <IconDownload size={18} />
        {files.length > 1 ? `Tout télécharger (${files.length})` : "Télécharger"}
      </Button>
      {error ? <Notice>{error}</Notice> : null}

      {open && images.length > 0 ? (
        <Viewer
          images={imageItems}
          zipName={`${baseName}.zip`}
          start={Math.min(Math.max(1, requested), imageItems.length) - 1}
          onClose={() => hide(["page"])}
        />
      ) : null}
    </div>
  );
}

/**
 * Vignette d'une page, de taille fixe (une feuille A4 en portrait) : rien ne
 * bouge pendant le chargement, et un chargeur montre que la photo arrive.
 */
function Thumbnail({
  item,
  label,
  onOpen,
}: {
  item: DownloadItem;
  label: string;
  onOpen: () => void;
}) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Agrandir la ${label.toLowerCase()}`}
      aria-busy={state === "loading"}
      className={cx(
        "border-line relative h-72 w-54 shrink-0 overflow-hidden rounded-md border sm:h-96 sm:w-72",
        state === "ready" ? "bg-bg" : "bg-surface-2",
      )}
    >
      {state === "loading" ? (
        <span className="text-subtle absolute inset-0 flex animate-pulse items-center justify-center">
          <Spinner />
        </span>
      ) : null}
      {state === "failed" ? (
        <span className="text-muted absolute inset-0 flex items-center justify-center p-3 text-center text-sm">
          Image indisponible. Recharge la page.
        </span>
      ) : null}
      {/* eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire du stockage privé */}
      <img
        src={item.url}
        alt={label}
        loading="lazy"
        onLoad={() => {
          setState("ready");
          // Prête à être enregistrée d'un geste (voir src/lib/files/save.ts).
          void prefetchFile(item).catch(() => undefined);
        }}
        onError={() => setState("failed")}
        className={cx(
          "absolute inset-0 size-full object-contain transition-opacity duration-300",
          state === "ready" ? "opacity-100" : "opacity-0",
        )}
      />
    </button>
  );
}

/** Visionneuse plein écran : glisser pour changer de page, enregistrer la page affichée. */
function Viewer({
  images,
  zipName,
  start,
  onClose,
}: {
  images: DownloadItem[];
  zipName: string;
  start: number;
  onClose: () => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(start);
  const [saving, setSaving] = useState<"one" | "all" | null>(null);

  useEffect(() => {
    const element = track.current;
    if (element) element.scrollTo({ left: start * element.clientWidth });
  }, [start]);

  const goTo = (next: number) => {
    const element = track.current;
    if (!element) return;
    element.scrollTo({ left: next * element.clientWidth, behavior: "smooth" });
  };
  const current = images[index];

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
          aria-label="Télécharger cette page"
          onClick={() => void save("one")}
          disabled={saving !== null}
          className={darkIconButton}
        >
          {saving === "one" ? <Spinner /> : <IconDownload size={22} />}
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={track}
          onScroll={(event) => {
            const element = event.currentTarget;
            setIndex(Math.round(element.scrollLeft / Math.max(1, element.clientWidth)));
          }}
          className="flex size-full snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overflow-y-hidden"
        >
          {images.map((image, position) => (
            <div
              key={image.url}
              className="flex size-full shrink-0 snap-center items-center justify-center p-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire du stockage privé */}
              <img
                src={image.url}
                alt={`Page ${position + 1}`}
                className="max-h-full max-w-full object-contain"
              />
            </div>
          ))}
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
