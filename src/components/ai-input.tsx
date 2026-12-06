"use client";

import { useState, type ComponentProps } from "react";
import { IconSparkle } from "./icons";
import { TextInput, cx } from "./ui";

// Champ dont la valeur a été proposée par l'IA (comme les suggestions d'Apple) :
// fond teinté, lettres dégradées qui flottent doucement, et la mention
// « Suggéré par l'IA ». Dès que l'élève touche le champ, le vrai texte
// reprend sa place ; dès qu'il le modifie, le champ redevient normal
// (`suggested` passe à faux chez l'appelant).

/**
 * Couleur d'une lettre le long d'un dégradé du thème : de la couleur d'action
 * (foncée) vers la couleur vive, sans dépasser 60 % de vif pour rester lisible.
 */
function letterColor(index: number, count: number): string {
  const share = count <= 1 ? 0 : Math.round((index / (count - 1)) * 60);
  return `color-mix(in oklab, var(--color-vivid) ${share}%, var(--color-accent))`;
}

export function AiTextInput({
  suggested,
  value,
  className,
  onFocus,
  onBlur,
  ...props
}: ComponentProps<"input"> & { suggested: boolean; value: string }) {
  const [focused, setFocused] = useState(false);
  const letters = [...value];
  const overlay = suggested && !focused && value.length > 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        <TextInput
          value={value}
          className={cx(
            className,
            suggested && "ai-suggested",
            // Sous les lettres animées, le vrai texte reste en place mais invisible.
            overlay && "text-transparent",
          )}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...props}
        />
        {overlay ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center overflow-hidden px-3.5 text-base font-medium whitespace-nowrap"
          >
            {letters.map((letter, index) => (
              <span
                key={index}
                className="ai-letter"
                style={{
                  color: letterColor(index, letters.length),
                  animationDelay: `${(index % 24) * 90}ms`,
                }}
              >
                {letter}
              </span>
            ))}
          </span>
        ) : null}
      </div>
      {suggested ? (
        <p className="flex items-center gap-1 text-[13px] font-medium whitespace-nowrap text-[#6b3fe0]">
          <IconSparkle size={14} />
          Suggéré par l&apos;IA
        </p>
      ) : null}
    </div>
  );
}
