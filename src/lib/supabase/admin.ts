import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv, supabaseServiceKey } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Client « clé de service » : contourne la RLS. Réservé aux écritures que seul le
 * serveur a le droit de faire (transcriptions, cours IA, réponses du chat,
 * nettoyage du stockage). Toujours APRÈS avoir vérifié les droits de l'élève
 * avec le client normal (createClient de ./server).
 */
export function createAdminClient() {
  return createClient<Database>(publicEnv().NEXT_PUBLIC_SUPABASE_URL, supabaseServiceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type SupabaseAdminClient = ReturnType<typeof createAdminClient>;
