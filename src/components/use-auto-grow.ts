"use client";

import { useLayoutEffect, type RefObject } from "react";

/**
 * Zone de saisie qui grandit avec le texte jusqu'à `maxLines` lignes, puis
 * défile (comme ChatGPT et Claude). Recalculée à chaque changement de `value`.
 */
export function useAutoGrow(
  ref: RefObject<HTMLTextAreaElement | null>,
  value: string,
  maxLines: number,
): void {
  useLayoutEffect(() => {
    const input = ref.current;
    if (!input) return;
    const style = getComputedStyle(input);
    const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    const max =
      parseFloat(style.lineHeight) * maxLines +
      parseFloat(style.paddingTop) +
      parseFloat(style.paddingBottom) +
      border;
    input.style.height = "auto";
    const wanted = input.scrollHeight + border;
    input.style.height = `${Math.min(wanted, max)}px`;
    input.style.overflowY = wanted > max ? "auto" : "hidden";
  }, [ref, value, maxLines]);
}
