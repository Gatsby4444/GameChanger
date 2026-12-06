"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { cx } from "@/components/ui";

// Accueil : deux onglets, « Infos » (le pratique) et « Flows » (le jeu).
// L'appareil retient le dernier onglet choisi ; « Infos » la première fois.

type Tab = "infos" | "flows";
const KEY = "vba:accueil:onglet";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export function HomeTabs({ infos, flows }: { infos: ReactNode; flows: ReactNode }) {
  const tab = useSyncExternalStore<Tab>(
    subscribe,
    () => (window.localStorage.getItem(KEY) === "flows" ? "flows" : "infos"),
    () => "infos",
  );
  const choose = (next: Tab) => {
    window.localStorage.setItem(KEY, next);
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
  };

  return (
    <>
      <div
        role="tablist"
        aria-label="Infos ou Flows"
        className="bg-surface grid grid-cols-2 rounded-md p-1"
      >
        {(["infos", "flows"] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => choose(value)}
            className={cx(
              "flex min-h-11 items-center justify-center rounded-[8px] text-[15px]",
              tab === value ? "bg-bg text-ink font-semibold shadow-sm" : "text-muted font-medium",
            )}
          >
            {value === "infos" ? "Infos" : "Flows"}
          </button>
        ))}
      </div>
      {/* Les deux restent montés : passer de l'un à l'autre est instantané. */}
      <div hidden={tab !== "infos"} className="flex flex-col gap-6">
        {infos}
      </div>
      <div hidden={tab !== "flows"}>{flows}</div>
    </>
  );
}
