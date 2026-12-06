"use client";

import { useState, type ReactNode } from "react";
import type { PersonOnline } from "@/lib/data/social";
import { Avatar, cx } from "@/components/ui";

/** Photos affichées les unes sur les autres ; au-delà, « +N ». */
const STACK_MAX = 3;

/**
 * En-tête de l'Accueil : le prénom, les camarades et amis connectés (photos
 * superposées, comme les participants d'un appel), la série et le niveau.
 * Toucher les photos déplie la liste des connectés sous l'en-tête.
 */
export function HomeHeader({
  firstName,
  online,
  chips,
}: {
  firstName: string | null;
  online: PersonOnline[];
  /** Flamme et niveau (rendus par le serveur). */
  chips: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const shown = online.slice(0, STACK_MAX);
  const more = online.length - shown.length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 shrink">
          <p className="truncate text-[15px] font-semibold">
            {firstName ? `Salut ${firstName}` : "Salut"}
          </p>
          <h1 className="text-[30px] leading-tight font-extrabold tracking-tight">Accueil</h1>
        </div>
        <div className="flex min-w-0 flex-1 justify-center">
          {online.length > 0 ? (
            <button
              type="button"
              aria-expanded={open}
              aria-label={`${online.length} connecté${online.length > 1 ? "s" : ""} : voir qui`}
              onClick={() => setOpen((value) => !value)}
              className="flex min-h-11 items-center rounded-full px-1"
            >
              {shown.map((person, index) => (
                <span
                  key={person.userId}
                  className={cx(
                    "ring-vivid relative rounded-full ring-2",
                    index > 0 && "-ml-2.5",
                    person.inFocus && "ring-focus",
                  )}
                  style={{ zIndex: STACK_MAX - index }}
                >
                  <Avatar name={person.firstName} src={person.avatarUrl} size={30} />
                </span>
              ))}
              {more > 0 ? (
                <span className="bg-bg text-ink ring-vivid relative -ml-2.5 flex h-[30px] min-w-[30px] items-center justify-center rounded-full px-1.5 text-[12px] font-semibold ring-2">
                  +{more}
                </span>
              ) : null}
              <span aria-hidden="true" className="bg-accent ml-1 size-2 rounded-full" />
            </button>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">{chips}</div>
      </div>

      {open ? (
        <ul
          aria-label="Connectés"
          className="-mx-4 flex [scrollbar-width:none] gap-3 overflow-x-auto px-4 pb-1"
        >
          {online.map((person) => (
            <li
              key={person.userId}
              className="flex w-16 shrink-0 flex-col items-center gap-1 text-center"
            >
              <Avatar
                name={person.firstName}
                src={person.avatarUrl}
                size={48}
                online={person.inFocus}
              />
              <p className="w-full truncate text-[12px] font-medium">{person.firstName}</p>
              <p className="w-full truncate text-[11px]">
                {person.inFocus ? "En focus" : person.isFriend ? "Ami" : "En ligne"}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
