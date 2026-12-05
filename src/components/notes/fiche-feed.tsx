"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Fiche } from "@/lib/data/notes";
import { deleteNoteAction, retryTranscriptionAction } from "@/app/actions/notes";
import { removeNotePageAction } from "@/app/actions/admin";
import { prefetchInBackground, saveFiles, type DownloadItem } from "@/lib/files/save";
import { noteFileBase, noteFileName } from "@/lib/rules/files";
import { formatRelative } from "@/lib/rules/time";
import { Markdown } from "@/components/markdown-client";
import { Menu, MenuItem, useOverlay } from "@/components/overlay";
import { Avatar, Badge, Button, Notice, Spinner, cx } from "@/components/ui";
import { IconChevronRight, IconDownload, IconFile, IconMore } from "@/components/icons";
import { ThanksButton } from "./thanks-button";
import { PhotoViewer, type ViewerImage } from "./photo-viewer";

// Toutes les fiches d'une séance, visibles sans les ouvrir une par une (maquette
// validée par Jay) : photos en éventail qui se déplie, PDF avec leur titre, texte
// avec « Lire la suite ». Toucher une page l'ouvre en plein écran.

const VIEWER = "photos";
const CARD_W = 118;
const CARD_GAP = 10;
const ROTATIONS = [-7, -3, 2, 6];

const SOURCE_LABEL = { photo: "Photos", pdf: "PDF", text: "Texte" } as const;

export function FicheFeed({
  fiches,
  sessionTitle,
  now,
}: {
  fiches: Fiche[];
  sessionTitle: string;
  /** Instant de référence (« il y a 2 h »), fourni par le serveur. */
  now: string;
}) {
  const { open, show, hide, params } = useOverlay(VIEWER);
  const openFicheId = open ? params.get("fiche") : null;
  const viewed = fiches.find((fiche) => fiche.id === openFicheId);

  if (fiches.length === 0) {
    return <p className="text-muted px-4 text-sm lg:px-0">Pas encore de fiche.</p>;
  }
  return (
    <div className="flex flex-col">
      {fiches.map((fiche) => (
        <FicheItem
          key={fiche.id}
          fiche={fiche}
          sessionTitle={sessionTitle}
          now={now}
          onOpenPage={(page) => show({ fiche: fiche.id, page: String(page + 1) })}
        />
      ))}
      {viewed && viewed.pages.length > 0 ? (
        <FicheViewer
          fiche={viewed}
          sessionTitle={sessionTitle}
          start={Number(params.get("page") ?? 1) - 1}
          onClose={() => hide(["fiche", "page"])}
        />
      ) : null}
    </div>
  );
}

function downloadItems(fiche: Fiche, sessionTitle: string): ViewerImage[] {
  const base = noteFileBase({
    authorName: fiche.anonymous ? null : fiche.authorName,
    sessionTitle,
    isTeacherDoc: fiche.isTeacherDoc,
  });
  if (fiche.pdfUrl) return [{ url: fiche.pdfUrl, name: noteFileName(base, 1, 1, "pdf") }];
  return fiche.pages.map((page, index) => ({
    url: page.fullUrl,
    previewUrl: page.thumbUrl,
    name: noteFileName(base, index + 1, fiche.pages.length, "jpg"),
  }));
}

function authorLabel(fiche: Fiche): string {
  if (fiche.isTeacherDoc)
    return fiche.authorName ? `Polycopié · ${fiche.authorName}` : "Polycopié du prof";
  if (fiche.anonymous) return fiche.isMine ? "Toi · anonyme" : "Anonyme";
  return fiche.authorName ?? "Un élève";
}

function FicheItem({
  fiche,
  sessionTitle,
  now,
  onOpenPage,
}: {
  fiche: Fiche;
  sessionTitle: string;
  now: string;
  onOpenPage: (page: number) => void;
}) {
  const [saving, setSaving] = useState(false);
  const items = downloadItems(fiche, sessionTitle);
  const zipName = `${noteFileBase({
    authorName: fiche.anonymous ? null : fiche.authorName,
    sessionTitle,
    isTeacherDoc: fiche.isTeacherDoc,
  })}.zip`;
  const saveAll = async () => {
    setSaving(true);
    await saveFiles(items, zipName);
    setSaving(false);
  };

  return (
    <article className="border-surface-2 border-t py-3 first:border-t-0">
      <header className="flex items-center gap-2.5 px-4 lg:px-0">
        <Avatar
          name={fiche.anonymous ? "?" : (fiche.authorName ?? "?")}
          src={fiche.authorAvatarUrl}
          size={34}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold">{authorLabel(fiche)}</p>
          <p className="text-muted truncate text-[12px]">
            {SOURCE_LABEL[fiche.source]}
            {fiche.source === "photo"
              ? ` · ${fiche.pages.length} page${fiche.pages.length > 1 ? "s" : ""}`
              : ""}
            {" · "}
            {formatRelative(new Date(fiche.createdAt), new Date(now))}
          </p>
        </div>
        <ThanksButton
          noteId={fiche.id}
          count={fiche.thanksCount}
          thanked={fiche.thankedByMe}
          disabled={fiche.isMine}
        />
        {fiche.canDelete ? <FicheMenu fiche={fiche} /> : null}
      </header>

      {fiche.title && fiche.source !== "pdf" ? (
        <p className="px-4 pt-1.5 text-[15px] font-medium break-words lg:px-0">{fiche.title}</p>
      ) : null}
      {fiche.status === "pending" && fiche.source !== "text" ? (
        <p className="text-muted flex items-center gap-2 px-4 pt-1 text-[13px] lg:px-0">
          <Spinner /> L&apos;IA lit cette fiche…
        </p>
      ) : fiche.status === "failed" || fiche.status === "unreadable" ? (
        <div className="px-4 pt-1.5 lg:px-0">
          <Badge tone="warn">
            {fiche.status === "unreadable" ? "Illisible : reprends la photo" : "Lecture échouée"}
          </Badge>
        </div>
      ) : null}

      <div className="pt-2.5">
        {fiche.source === "photo" ? (
          <Fan
            fiche={fiche}
            items={items}
            onOpenPage={onOpenPage}
            saving={saving}
            onSaveAll={saveAll}
          />
        ) : fiche.source === "pdf" ? (
          <PdfCard fiche={fiche} items={items} saving={saving} onSave={saveAll} />
        ) : (
          <TextNote text={fiche.text ?? ""} />
        )}
      </div>
    </article>
  );
}

/** Les pages empilées en éventail ; un toucher les déplie en une rangée qu'on fait glisser. */
function Fan({
  fiche,
  items,
  onOpenPage,
  saving,
  onSaveAll,
}: {
  fiche: Fiche;
  items: DownloadItem[];
  onOpenPage: (page: number) => void;
  saving: boolean;
  onSaveAll: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const count = fiche.pages.length;
  if (count === 0) return null;
  const trackWidth = expanded ? (count - 1) * (CARD_W + CARD_GAP) + CARD_W + 8 : 320;

  return (
    <div className="flex flex-col gap-2">
      <div
        className={cx(
          "[scrollbar-width:none] px-4 lg:px-0",
          expanded ? "overflow-x-auto" : "overflow-visible",
        )}
      >
        <div
          className="relative h-[176px] transition-[width] duration-500"
          style={{ width: trackWidth }}
        >
          {fiche.pages.map((page, index) => {
            const shown = Math.min(index, ROTATIONS.length - 1);
            const transform = expanded
              ? `translateX(${index * (CARD_W + CARD_GAP)}px) rotate(0deg)`
              : `translateX(${shown * 12}px) rotate(${ROTATIONS[shown]}deg)`;
            return (
              <button
                key={page.fullUrl}
                type="button"
                aria-label={
                  expanded
                    ? `Ouvrir la page ${index + 1} en plein écran`
                    : `Déplier les ${count} pages`
                }
                onClick={() => {
                  if (expanded) {
                    onOpenPage(index);
                    return;
                  }
                  setExpanded(true);
                  // Prêtes à être enregistrées d'un geste (src/lib/files/save.ts), sans
                  // passer devant les photos affichées.
                  void prefetchInBackground(items);
                }}
                className="bg-surface-2 absolute top-1.5 left-0 h-[158px] overflow-hidden rounded-md shadow-[0_1px_2px_rgba(0,0,0,0.08),0_4px_14px_rgba(0,0,0,0.1)]"
                style={{
                  width: CARD_W,
                  transform,
                  opacity: expanded || index < ROTATIONS.length ? 1 : 0,
                  zIndex: expanded ? 1 : count - index,
                  transition: `transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) ${expanded ? index * 35 : 0}ms, opacity 0.3s`,
                }}
              >
                <FanImage src={page.thumbUrl} alt={`Page ${index + 1}`} />
              </button>
            );
          })}
          {!expanded ? (
            <button
              type="button"
              onClick={() => {
                setExpanded(true);
                void prefetchInBackground(items);
              }}
              className="border-line bg-bg absolute top-[58px] left-[176px] inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold"
            >
              {count} page{count > 1 ? "s" : ""}
              <IconChevronRight size={14} />
            </button>
          ) : null}
        </div>
      </div>
      {expanded ? (
        <div className="flex gap-2 px-4 lg:px-0">
          <Button variant="secondary" size="sm" onClick={() => setExpanded(false)}>
            Replier
          </Button>
          <Button variant="secondary" size="sm" pending={saving} onClick={onSaveAll}>
            <IconDownload size={15} />
            {count > 1 ? "Tout télécharger" : "Télécharger"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function FanImage({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      {!loaded ? (
        <span className="text-subtle absolute inset-0 flex items-center justify-center">
          <Spinner />
        </span>
      ) : null}
      {/* eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire du stockage privé */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        className={cx(
          "absolute inset-0 size-full object-cover transition-opacity duration-300",
          loaded ? "opacity-100" : "opacity-0",
        )}
      />
    </>
  );
}

function PdfCard({
  fiche,
  items,
  saving,
  onSave,
}: {
  fiche: Fiche;
  items: DownloadItem[];
  saving: boolean;
  onSave: () => void;
}) {
  return (
    <div className="border-line mx-4 flex items-center gap-3 rounded-xl border p-3.5 lg:mx-0">
      <a
        href={fiche.pdfUrl ?? undefined}
        target="_blank"
        rel="noreferrer"
        className="flex min-w-0 flex-1 items-center gap-3"
      >
        <span className="border-line bg-surface text-muted flex h-14 w-11 shrink-0 flex-col items-center justify-end rounded-md border pb-1.5 text-[10px] font-bold">
          <IconFile size={16} />
          PDF
        </span>
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold break-words">
            {fiche.title ?? "Document PDF"}
          </span>
          <span className="text-muted block text-[12px]">Toucher pour l&apos;ouvrir</span>
        </span>
      </a>
      <Button
        aria-label="Télécharger le PDF"
        className="size-11 shrink-0 rounded-full px-0"
        pending={saving}
        disabled={items.length === 0}
        onClick={onSave}
      >
        <IconDownload size={18} />
      </Button>
    </div>
  );
}

function TextNote({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 280;
  return (
    <div className="bg-surface mx-4 rounded-xl px-3.5 py-3 lg:mx-0">
      {/* Replié : le bas s'estompe au lieu de couper une ligne en deux. */}
      <div
        className={cx(
          "overflow-hidden",
          long && !open && "max-h-28 [mask-image:linear-gradient(to_bottom,black_55%,transparent)]",
        )}
      >
        <Markdown>{text}</Markdown>
      </div>
      {long ? (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="text-accent mt-1 min-h-11 text-[14px] font-semibold"
        >
          {open ? "Réduire" : "Lire la suite"}
        </button>
      ) : null}
    </div>
  );
}

/** Menu « ⋯ » d'une fiche (auteur ou admin). */
function FicheMenu({ fiche }: { fiche: Fiche }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const canRetry =
    fiche.source !== "text" && (fiche.status === "failed" || fiche.status === "unreadable");

  return (
    <Menu label="Plus d'actions sur la fiche" trigger={<IconMore size={20} />}>
      {(close) =>
        confirming ? (
          <div className="flex flex-col gap-2 p-2">
            <p className="text-sm">
              Supprimer cette fiche ? Les points gagnés avec seront retirés. C&apos;est définitif.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Annuler
              </Button>
              <Button
                variant="danger"
                pending={pending}
                onClick={() =>
                  startTransition(async () => {
                    const result = await deleteNoteAction(fiche.id);
                    if (result.ok) {
                      close();
                      router.refresh();
                    } else setMessage(result.message);
                  })
                }
              >
                Supprimer
              </Button>
            </div>
            {message ? <Notice>{message}</Notice> : null}
          </div>
        ) : (
          <>
            {canRetry ? (
              <MenuItem
                onSelect={() =>
                  startTransition(async () => {
                    const result = await retryTranscriptionAction(fiche.id);
                    setMessage(result.ok ? "Nouvelle lecture lancée." : result.message);
                    close();
                    router.refresh();
                  })
                }
              >
                Relancer la lecture par l&apos;IA
              </MenuItem>
            ) : null}
            <MenuItem tone="danger" onSelect={() => setConfirming(true)}>
              Supprimer la fiche
            </MenuItem>
          </>
        )
      }
    </Menu>
  );
}

function FicheViewer({
  fiche,
  sessionTitle,
  start,
  onClose,
}: {
  fiche: Fiche;
  sessionTitle: string;
  start: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const items = downloadItems(fiche, sessionTitle);
  const caption = fiche.anonymous
    ? "Fiche anonyme"
    : fiche.authorName
      ? `Fiche de ${fiche.authorName}`
      : undefined;
  return (
    <PhotoViewer
      images={items}
      zipName={`${noteFileBase({
        authorName: fiche.anonymous ? null : fiche.authorName,
        sessionTitle,
        isTeacherDoc: fiche.isTeacherDoc,
      })}.zip`}
      start={Math.min(Math.max(0, start), Math.max(0, items.length - 1))}
      onClose={onClose}
      caption={fiche.title ? `${fiche.title}${caption ? ` · ${caption}` : ""}` : caption}
      onRemovePage={
        fiche.canDelete
          ? async (index) => {
              const result = await removeNotePageAction(fiche.id, index + 1);
              if (result.ok) router.refresh();
              return result.ok;
            }
          : undefined
      }
    />
  );
}
