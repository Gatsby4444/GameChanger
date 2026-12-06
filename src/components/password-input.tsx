"use client";

import { useState, type ComponentProps } from "react";
import { IconEye, IconEyeOff } from "./icons";
import { cx, inputClass } from "./ui";

/**
 * Champ de mot de passe avec un bouton « œil » pour voir ce qu'on tape (comme
 * iOS, Google ou Instagram). Le bouton reste dans le champ, à droite.
 */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        type={visible ? "text" : "password"}
        className={cx(inputClass, "pr-12", className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        aria-pressed={visible}
        className="text-muted hover:text-ink absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-md"
      >
        {visible ? <IconEyeOff size={20} /> : <IconEye size={20} />}
      </button>
    </div>
  );
}
