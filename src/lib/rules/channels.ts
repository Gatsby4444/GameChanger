// Matières (salons) : groupe facultatif de A à Z (« Anglais · Groupe A »).
// Le nom affiché est calculé par la base (colonne display_name) : on ne le
// recompose jamais ici. Seule la liste des lettres proposées vit dans ce fichier,
// et la base refuse toute autre valeur (contrainte).

export const SECTION_LETTERS: readonly string[] = Array.from({ length: 26 }, (_, index) =>
  String.fromCharCode(65 + index),
);

/** Lettre choisie dans un formulaire (« » = sans groupe). */
export function parseSection(value: string): string | null {
  const letter = value.trim().toUpperCase();
  return SECTION_LETTERS.includes(letter) ? letter : null;
}
