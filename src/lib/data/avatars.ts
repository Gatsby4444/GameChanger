import "server-only";
import { createClient } from "@/lib/supabase/server";
import { AVATAR_BUCKET } from "@/config/app";

// Photos de profil : un bucket privé. La base décide qui peut voir la photo de
// qui (soi-même, et les élèves avec qui on partage une classe) au moment de
// fabriquer l'adresse signée ; l'écran ne reçoit que des adresses temporaires.

const SIGNED_URL_SECONDS = 60 * 60;

/** Adresses signées des photos de profil, par chemin (absentes si refusées). */
export async function signAvatarPaths(paths: readonly string[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  const urls = new Map<string, string>();
  if (unique.length === 0) return urls;
  const supabase = await createClient();
  const { data } = await supabase.storage
    .from(AVATAR_BUCKET)
    .createSignedUrls(unique, SIGNED_URL_SECONDS);
  for (const item of data ?? []) {
    if (item.path && item.signedUrl && !item.error) urls.set(item.path, item.signedUrl);
  }
  return urls;
}

/** Une seule photo (null si pas de photo ou refusée). */
export async function signAvatar(path: string | null): Promise<string | null> {
  if (!path) return null;
  return (await signAvatarPaths([path])).get(path) ?? null;
}
