// Noms des fichiers téléchargés depuis une fiche : lisibles, sans accents ni
// espaces (certains téléphones et ordinateurs les abîment), et uniques par page.

import { foldForSearch } from "./threads";

function slug(text: string): string {
  return foldForSearch(text)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

/** « fiche-charles-sed », ou « polycopie-sed » pour un polycopié du prof. */
export function noteFileBase(note: {
  /** null : fiche anonyme. */
  authorName: string | null;
  sessionTitle: string;
  isTeacherDoc: boolean;
}): string {
  const parts = note.isTeacherDoc
    ? ["polycopie", slug(note.sessionTitle)]
    : [
        "fiche",
        note.authorName === null ? "anonyme" : slug(note.authorName),
        slug(note.sessionTitle),
      ];
  return parts.filter(Boolean).join("-") || "fiche";
}

/** Nom d'une page : « fiche-charles-sed-page-2.jpg » ; un seul fichier : sans numéro. */
export function noteFileName(base: string, page: number, total: number, extension: string): string {
  return total > 1 ? `${base}-page-${page}.${extension}` : `${base}.${extension}`;
}

/** Miniature d'une page photo, rangée à côté d'elle : « …/2.jpg » → « …/2.thumb.jpg ». */
export function thumbnailPathOf(path: string): string {
  return path.replace(/(\.[a-z0-9]+)?$/i, ".thumb.jpg");
}
