import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { UPLOAD } from "@/config/app";
import { thumbnailPathOf } from "@/lib/rules/files";

/**
 * Efface des fichiers de fiches du stockage. À n'appeler qu'APRÈS que la base a
 * accepté la suppression au nom de l'élève (c'est elle qui vérifie le droit) :
 * la clé de service permet alors d'effacer aussi les fichiers déposés par d'autres.
 */
export async function removeNoteFiles(pages: readonly string[]): Promise<void> {
  // Chaque photo a sa miniature à côté d'elle : on les efface ensemble (une
  // miniature absente n'est pas une erreur pour le stockage).
  const paths = pages.flatMap((path) =>
    path.endsWith(".pdf") ? [path] : [path, thumbnailPathOf(path)],
  );
  if (paths.length === 0) return;
  for (let start = 0; start < paths.length; start += 100) {
    const { error } = await createAdminClient()
      .storage.from(UPLOAD.bucket)
      .remove(paths.slice(start, start + 100));
    if (error) console.error("[storage] suppression", error.message);
  }
}
