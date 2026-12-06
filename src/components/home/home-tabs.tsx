"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { segmentClass } from "@/components/ui";

// Accueil : deux onglets, « Infos » (le pratique) et « Flows » (le jeu).
// L'appareil retient le dernier onglet choisi ; « Flows » la première fois (décision de
// Jay, 2026-12-06 : le plus impressionnant en premier).
// L'en-tête (prénom, connectés, série, niveau) et les onglets forment un bandeau
// de la couleur vive du thème, collé au haut de l'écran sur téléphone.

type Tab = "infos" | "flows";
const KEY = "vba:accueil:onglet";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export function HomeTabs({
  header,
  infos,
  flows,
}: {
  header: ReactNode;
  infos: ReactNode;
  flows: ReactNode;
}) {
  const tab = useSyncExternalStore<Tab>(
    subscribe,
    () => (window.localStorage.getItem(KEY) === "infos" ? "infos" : "flows"),
    () => "flows",
  );
  const choose = (next: Tab) => {
    window.localStorage.setItem(KEY, next);
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
  };

  return (
    <>
      <div className="bg-vivid text-on-vivid -mx-4 -mt-5 flex flex-col gap-4 rounded-b-[28px] px-4 pt-6 pb-4 lg:mx-0 lg:mt-0 lg:rounded-[28px] lg:px-5">
        {header}
        <div
          role="tablist"
          aria-label="Flows ou Infos"
          className="bg-bg/35 grid grid-cols-2 rounded-[14px] p-1"
        >
          {(["flows", "infos"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => choose(value)}
              className={segmentClass(tab === value)}
            >
              {value === "infos" ? "Infos" : "Flows"}
            </button>
          ))}
        </div>
      </div>
      {/* Les deux restent montés : passer de l'un à l'autre est instantané. */}
      <div hidden={tab !== "infos"} className="stagger flex flex-col gap-6">
        {infos}
      </div>
      <div hidden={tab !== "flows"} className="stagger">
        {flows}
      </div>
    </>
  );
}
