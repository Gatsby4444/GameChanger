"use client";

import { useRouter } from "next/navigation";
import type { Fiche } from "@/lib/data/notes";
import { removeNotePageAction } from "@/app/actions/admin";
import { noteFileBase } from "@/lib/rules/files";
import { commentCountLabel } from "@/lib/rules/comments";
import { Reactions } from "@/components/reactions/reactions";
import { useOverlay } from "@/components/overlay";
import { IconChat } from "@/components/icons";
import { FicheBody, FicheHeader, downloadItems } from "./fiche-parts";
import { FichePage, FICHE_PAGE } from "./fiche-page";
import { PhotoViewer } from "./photo-viewer";
import { settle } from "@/lib/settle";

// Toutes les fiches d'une séance, visibles sans les ouvrir une par une (maquette
// validée par Jay) : photos en éventail qui se déplie, PDF avec leur titre, texte
// avec « Lire la suite ». Toucher une page l'ouvre en plein écran ; toucher
// l'en-tête ouvre la page de la fiche et ses commentaires (?vue=fiche&id=…).

const VIEWER = "photos";

export function FicheFeed({
  fiches,
  sessionTitle,
  channelName,
  now,
}: {
  fiches: Fiche[];
  sessionTitle: string;
  channelName: string;
  /** Instant de référence (« il y a 2 h »), fourni par le serveur. */
  now: string;
}) {
  const photos = useOverlay(VIEWER);
  const page = useOverlay(FICHE_PAGE);
  const viewed = photos.open
    ? fiches.find((fiche) => fiche.id === photos.params.get("fiche"))
    : undefined;
  const opened = page.open ? fiches.find((fiche) => fiche.id === page.params.get("id")) : undefined;
  const openPage = (fiche: Fiche, index: number) =>
    photos.show({ fiche: fiche.id, page: String(index + 1) });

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
          onOpenPage={(index) => openPage(fiche, index)}
          onOpenFiche={() => page.show({ id: fiche.id })}
        />
      ))}
      {opened ? (
        <FichePage
          fiche={opened}
          sessionTitle={sessionTitle}
          channelName={channelName}
          now={now}
          onOpenPage={(index) => openPage(opened, index)}
          onClose={() => page.hide(["id"])}
        />
      ) : null}
      {viewed && viewed.pages.length > 0 ? (
        <FicheViewer
          fiche={viewed}
          sessionTitle={sessionTitle}
          start={Number(photos.params.get("page") ?? 1) - 1}
          onClose={() => photos.hide(["fiche", "page"])}
        />
      ) : null}
    </div>
  );
}

function FicheItem({
  fiche,
  sessionTitle,
  now,
  onOpenPage,
  onOpenFiche,
}: {
  fiche: Fiche;
  sessionTitle: string;
  now: string;
  onOpenPage: (page: number) => void;
  onOpenFiche: () => void;
}) {
  return (
    <article className="border-surface-2 border-t py-3 first:border-t-0">
      <FicheHeader fiche={fiche} now={now} onOpen={onOpenFiche} />
      <FicheBody fiche={fiche} sessionTitle={sessionTitle} onOpenPage={onOpenPage} />
      <div className="mx-4 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 lg:mx-0">
        <Reactions kind="note" id={fiche.id} initial={fiche.reactions} />
        <button
          type="button"
          onClick={onOpenFiche}
          className="text-muted hover:text-ink inline-flex min-h-11 items-center gap-1.5 text-[14px]"
        >
          <IconChat size={18} />
          {commentCountLabel(fiche.commentCount)}
        </button>
      </div>
    </article>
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
              const result = await settle(removeNotePageAction(fiche.id, index + 1));
              if (result.ok) router.refresh();
              return result.ok;
            }
          : undefined
      }
    />
  );
}
