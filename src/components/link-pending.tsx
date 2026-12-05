"use client";

import type { ReactNode } from "react";
import { useLinkStatus } from "next/link";
import { PendingContent, Spinner, cx } from "./ui";

// Retour immédiat quand on touche un lien : tant que la page suivante n'est pas
// prête, un petit chargeur montre que le geste a été pris en compte.
// (Si la page était déjà préchargée, la navigation est instantanée et rien ne s'affiche.)

/** À placer DANS un <Link> en forme de bouton : le contenu laisse place au chargeur. */
export function LinkPending({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return <PendingContent pending={pending}>{children}</PendingContent>;
}

/** À placer dans un lien « ligne » (carte, onglet) : petit chargeur à taille fixe. */
export function LinkPendingDot({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-flex size-4 shrink-0 items-center justify-center transition-opacity",
        pending ? "opacity-100" : "opacity-0",
        className,
      )}
    >
      {pending ? <Spinner /> : null}
    </span>
  );
}
