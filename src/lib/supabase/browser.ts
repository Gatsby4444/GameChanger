import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";

let client: ReturnType<typeof createBrowserClient<Database>> | null = null;

/**
 * Client Supabase du navigateur, utilisé seulement pour ce qui ne peut pas
 * passer par le serveur : l'envoi direct des photos vers le stockage et le
 * temps réel (Presence du mode focus). Une seule instance par onglet.
 */
export function getBrowserClient() {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      throw new Error(
        "Configuration Supabase absente (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).",
      );
    }
    client = createBrowserClient<Database>(url, key);
  }
  return client;
}
