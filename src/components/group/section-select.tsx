"use client";

import { SECTION_LETTERS } from "@/lib/rules/channels";
import { cx, inputClass } from "@/components/ui";

/**
 * Groupe d'une matière : « Sans groupe » ou une lettre de A à Z. Contrôlé
 * (`value` + `onChange`, réglages) ou dans un formulaire (`name`, création).
 */
export function SectionSelect({
  value,
  onChange,
  name,
  compact = false,
}: {
  value?: string;
  onChange?: (value: string) => void;
  name?: string;
  compact?: boolean;
}) {
  return (
    <select
      name={name}
      {...(value === undefined ? { defaultValue: "" } : { value })}
      onChange={onChange ? (event) => onChange(event.target.value) : undefined}
      aria-label="Groupe"
      // « w-auto! » : la largeur pleine des champs (inputClass) ne doit pas gagner ;
      // sinon le sélecteur écrase le nom de la matière (retour iPhone de Jay).
      className={cx(inputClass, "w-auto! shrink-0 pr-8", compact && "min-h-11 px-3")}
    >
      <option value="">Sans groupe</option>
      {SECTION_LETTERS.map((letter) => (
        <option key={letter} value={letter}>
          Groupe {letter}
        </option>
      ))}
    </select>
  );
}
