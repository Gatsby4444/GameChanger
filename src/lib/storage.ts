import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { UPLOAD } from "@/config/app";

/**
 * Efface des fichiers de fiches du stockage. À n'appeler qu'APRÈS que la base a
 * accepté la suppression au nom de l'élève (c'est elle qui vérifie le droit) :
 * la clé de service permet alors d'effacer aussi les fichiers déposés par d'autres.
 */
export async function removeNoteFiles(paths: readonly string[]): Promise<void> {
  if (paths.length === 0) return;
  for (let start = 0; start < paths.length; start += 100) {
    const { error } = await createAdminClient()
      .storage.from(UPLOAD.bucket)
      .remove(paths.slice(start, start + 100));
    if (error) console.error("[storage] suppression", error.message);
  }
}
