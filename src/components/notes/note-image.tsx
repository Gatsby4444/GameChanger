"use client";

import { useState } from "react";
import { cx } from "@/components/ui";

/**
 * Page photo d'une fiche. Tant que l'image arrive, un emplacement de la taille
 * d'une feuille « respire » (au lieu d'un cadre vide) ; l'image apparaît ensuite
 * en fondu. Si elle ne peut pas être chargée, on le dit.
 */
export function NoteImage({ src, alt }: { src: string; alt: string }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  return (
    <a
      href={src}
      target="_blank"
      rel="noreferrer"
      className="border-line bg-surface relative block aspect-[3/4] h-72 shrink-0 overflow-hidden rounded-md border sm:h-96"
      aria-busy={state === "loading"}
    >
      {state === "loading" ? (
        <span className="bg-surface-2 absolute inset-0 animate-pulse" aria-hidden="true" />
      ) : null}
      {state === "failed" ? (
        <span className="text-muted absolute inset-0 flex items-center justify-center p-3 text-center text-sm">
          Image indisponible. Recharge la page.
        </span>
      ) : null}
      {/* eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire du stockage privé */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setState("ready")}
        onError={() => setState("failed")}
        className={cx(
          "size-full object-contain transition-opacity duration-300",
          state === "ready" ? "opacity-100" : "opacity-0",
        )}
      />
    </a>
  );
}
