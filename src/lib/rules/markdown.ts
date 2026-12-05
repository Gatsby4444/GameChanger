// Préparation d'un texte Markdown avant affichage.

const PAGE_MARKER = /^[ \t]*<!--\s*page\s+(\d{1,3})\s*-->[ \t]*$/gim;

/**
 * Les transcriptions portent des repères « <!-- page N --> » (utiles à l'IA pour
 * citer les pages). Ils deviennent un petit intertitre « Page N » à l'écran.
 */
export function prepareMarkdown(text: string): string {
  return text.replace(PAGE_MARKER, (_match, page: string) => `\n###### Page ${page}\n`);
}
