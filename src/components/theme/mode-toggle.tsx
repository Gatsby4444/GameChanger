"use client";

import { cx } from "@/components/ui";
import { readAppearance, waveOriginOf } from "@/lib/theme-client";
import { ModeIcon } from "./mode-icon";
import { useAppearance, useChangeAppearance } from "./use-appearance";

/**
 * Bouton soleil / lune de la barre du haut (PC) : passe de clair à sombre et
 * inversement, avec la vague. Il impose Clair ou Sombre (il quitte « Auto »,
 * qui se rechoisit dans Profil).
 */
export function ModeToggle({ className }: { className?: string }) {
  const appearance = useAppearance();
  const { change } = useChangeAppearance();
  const dark = appearance?.scheme === "dark";
  return (
    <button
      type="button"
      onClick={(event) => {
        const next = readAppearance().scheme === "dark" ? "light" : "dark";
        change({ mode: next }, waveOriginOf(event.currentTarget));
      }}
      aria-label={dark ? "Passer en mode clair" : "Passer en mode sombre"}
      title={dark ? "Mode clair" : "Mode sombre"}
      className={cx(
        "text-ink hover:bg-surface flex size-11 items-center justify-center rounded-full transition-colors active:scale-95",
        className,
      )}
    >
      <ModeIcon size={22} />
    </button>
  );
}
