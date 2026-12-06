import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import {
  MODE_COOKIE,
  THEME_COOKIE,
  parseMode,
  parseTheme,
  type ColorMode,
  type ColorTheme,
} from "@/lib/rules/themes";

// Le thème et le mode font foi sur le COMPTE (profiles.color_theme, color_mode).
// Les cookies n'en sont que la copie sur l'appareil, lue par themeBootScript avant
// le premier dessin (la coquille des pages reste statique : aucune lecture de
// session pour la dessiner). Ils sont donc lisibles par le navigateur (pas
// httpOnly) et ne contiennent rien d'autre qu'un nom de thème ou de mode.

const ONE_YEAR = 60 * 60 * 24 * 365;

async function remember(name: string, value: string): Promise<void> {
  const store = await cookies();
  store.set(name, value, {
    path: "/",
    maxAge: ONE_YEAR,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}

/** Recopie un thème sur l'appareil. Uniquement dans une action serveur ou une route. */
export async function rememberTheme(theme: ColorTheme): Promise<void> {
  await remember(THEME_COOKIE, theme);
}

/** Recopie un mode sur l'appareil. Uniquement dans une action serveur ou une route. */
export async function rememberMode(mode: ColorMode): Promise<void> {
  await remember(MODE_COOKIE, mode);
}

/** Après une connexion : l'appareil reprend le thème et le mode du compte. */
export async function rememberThemeOfCurrentUser(): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const { data, error } = await supabase
    .from("profiles")
    .select("color_theme, color_mode")
    .eq("id", user.id)
    .maybeSingle();
  // Lecture ratée : on ne touche pas aux cookies (l'appareil garde ce qu'il avait).
  if (error) {
    console.error("[theme] lecture du profil", error.code);
    return;
  }
  await rememberTheme(parseTheme(data?.color_theme));
  await rememberMode(parseMode(data?.color_mode));
}
