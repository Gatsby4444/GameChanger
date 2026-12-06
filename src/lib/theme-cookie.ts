import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { THEME_COOKIE, parseTheme, type ColorTheme } from "@/lib/rules/themes";

// Le thème fait foi sur le COMPTE (profiles.color_theme). Le cookie n'en est que la
// copie sur l'appareil, lue par themeBootScript avant le premier dessin (la
// coquille des pages reste statique : aucune lecture de session pour la dessiner).
// Il est donc lisible par le navigateur (pas httpOnly) et ne contient rien d'autre
// qu'un nom de thème.

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Recopie un thème sur l'appareil. Uniquement dans une action serveur ou une route. */
export async function rememberTheme(theme: ColorTheme): Promise<void> {
  const store = await cookies();
  store.set(THEME_COOKIE, theme, {
    path: "/",
    maxAge: ONE_YEAR,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}

/** Après une connexion : l'appareil reprend le thème du compte. */
export async function rememberThemeOfCurrentUser(): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const { data, error } = await supabase
    .from("profiles")
    .select("color_theme")
    .eq("id", user.id)
    .maybeSingle();
  // Lecture ratée : on ne touche pas au cookie (l'appareil garde ce qu'il avait).
  if (error) {
    console.error("[theme] lecture du profil", error.code);
    return;
  }
  await rememberTheme(parseTheme(data?.color_theme));
}
