// Libellé des sources d'une section du cours IA : « fiche de Léo p. 2 · fiche d'Inès ».

export type NoteLabelInfo = { authorName: string; isTeacherDoc: boolean };

function elide(name: string): string {
  return /^[aeiouéèêàâîïôûhAEIOUÉÈÊÀÂÎÏÔÛH]/.test(name) ? `d'${name}` : `de ${name}`;
}

export function noteLabel(info: NoteLabelInfo): string {
  return info.isTeacherDoc ? "polycopié du prof" : `fiche ${elide(info.authorName)}`;
}

export function formatSources(
  refs: readonly { noteId: string; pages: readonly number[] }[],
  notes: ReadonlyMap<string, NoteLabelInfo>,
): string {
  return refs
    .filter((ref) => notes.has(ref.noteId))
    .map((ref) => {
      const info = notes.get(ref.noteId) as NoteLabelInfo;
      const pages = [...new Set(ref.pages)].sort((a, b) => a - b);
      const suffix = pages.length === 0 ? "" : ` p. ${pages.join(", ")}`;
      return `${noteLabel(info)}${suffix}`;
    })
    .join(" · ");
}
