"use server";

import { createClient } from "@/lib/supabase/server";

// « Je suis là » : l'app ouverte le redit toutes les minutes. La base n'écrit
// qu'une fois toutes les 20 s au plus, et rien sans élève connecté.
export async function touchPresenceAction(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("touch_presence");
  if (error) console.error("[presence]", error.code, error.message);
}
