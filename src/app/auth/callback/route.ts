import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/rules/redirect";
import { rememberThemeOfCurrentUser } from "@/lib/theme-cookie";

/** Retour de Google ou du lien de confirmation (flux PKCE : ?code=…). */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // L'appareil reprend le thème de couleurs du compte (Google, lien d'email).
      await rememberThemeOfCurrentUser();
      return NextResponse.redirect(new URL(next, origin));
    }
    console.error("[auth/callback]", error.code);
  }
  return NextResponse.redirect(new URL("/login?erreur=lien", origin));
}
