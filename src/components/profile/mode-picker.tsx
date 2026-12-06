"use client";

import { Notice, segmentClass, segmentTrackClass } from "@/components/ui";
import { IconAutoMode } from "@/components/icons";
import { ModeIcon } from "@/components/theme/mode-icon";
import { useAppearance, useChangeAppearance } from "@/components/theme/use-appearance";
import { COLOR_MODES, MODE_LABELS, type ColorMode } from "@/lib/rules/themes";
import { waveOriginOf } from "@/lib/theme-client";

/**
 * Mode d'affichage : Auto (suit le téléphone), Clair ou Sombre. Il se combine avec
 * le thème de couleurs choisi juste en dessous.
 */
export function ModePicker({ current }: { current: ColorMode }) {
  const selected = useAppearance()?.mode ?? current;
  const { change, error } = useChangeAppearance();
  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label="Mode d'affichage"
        className={`${segmentTrackClass} grid-cols-3`}
      >
        {COLOR_MODES.map((mode) => {
          const active = mode === selected;
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={(event) => change({ mode }, waveOriginOf(event.currentTarget))}
              className={segmentClass(active)}
            >
              {mode === "auto" ? (
                <IconAutoMode size={18} />
              ) : (
                // Aperçu figé de l'icône : soleil pour Clair, lune pour Sombre.
                <span data-scheme-icon={mode}>
                  <ModeIcon size={18} />
                </span>
              )}
              {MODE_LABELS[mode]}
            </button>
          );
        })}
      </div>
      {error ? <Notice>{error}</Notice> : null}
    </div>
  );
}
