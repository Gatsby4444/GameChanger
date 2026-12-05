import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { publicEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Client Supabase au nom de l'élève connecté (cookies de session).
 * La RLS s'applique : c'est le client à utiliser par défaut côté serveur.
 */
export async function createClient() {
  // cookies() d'abord : c'est ce qui rend la page dynamique au build ; la
  // configuration n'est lue qu'à la requête.
  const cookieStore = await cookies();
  const env = publicEnv();
  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Appelé depuis un Server Component : écrire un cookie y est interdit.
            // Sans conséquence : le proxy (src/proxy.ts) rafraîchit déjà la session.
          }
        },
      },
    },
  );
}

export type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;
