import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy-session";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Tout sauf les fichiers statiques, les images et les fichiers de la PWA
    // (service worker et page « Pas de connexion », lisibles sans être connecté).
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|hors-ligne\\.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|webmanifest)$).*)",
  ],
};
