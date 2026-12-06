"use client";

import { Notice, cx } from "@/components/ui";
import { IconCheck } from "@/components/icons";
import { useAppearance, useChangeAppearance } from "@/components/theme/use-appearance";
import { COLOR_THEMES, THEME_LABELS, type ColorTheme } from "@/lib/rules/themes";
import { waveOriginOf } from "@/lib/theme-client";

/**
 * Choix du thème de couleurs. Chaque case est un aperçu dessiné DANS son thème
 * (data-theme sur la case), et dans le mode affiché (clair ou sombre). Le
 * changement s'applique tout de suite, avec la vague ; si le serveur refuse, la
 * page revient au thème d'avant.
 */
export function ThemePicker({ current }: { current: ColorTheme }) {
  const selected = useAppearance()?.theme ?? current;
  const { change, error } = useChangeAppearance();

  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Thème de couleurs" className="grid grid-cols-2 gap-3">
        {COLOR_THEMES.map((theme) => {
          const active = theme === selected;
          return (
            <button
              key={theme}
              type="button"
              role="radio"
              aria-checked={active}
              data-theme={theme}
              onClick={(event) => change({ theme }, waveOriginOf(event.currentTarget))}
              className={cx(
                "bg-bg flex flex-col overflow-hidden rounded-[18px] border-2 text-left",
                active ? "border-accent" : "border-line",
              )}
            >
              {/* Aperçu : la couleur vive, l'action (foncée) et les récompenses. */}
              <span className="bg-vivid flex h-16 items-end gap-1.5 px-3 pb-2.5">
                <span className="bg-accent h-6 w-12 rounded-full" />
                <span className="bg-reward ring-bg h-6 w-8 rounded-full ring-2" />
              </span>
              <span className="text-ink flex min-h-12 items-center justify-between gap-2 px-3 text-[15px] font-semibold">
                {THEME_LABELS[theme]}
                {active ? (
                  <span className="bg-accent text-on-accent flex size-6 items-center justify-center rounded-full">
                    <IconCheck size={14} />
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      {error ? <Notice>{error}</Notice> : null}
    </div>
  );
}
