import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import type { Enums } from "@/lib/supabase/types";
import { parseMode, parseTheme, type ColorMode, type ColorTheme } from "@/lib/rules/themes";

export type MyProfile = {
  id: string;
  email: string | null;
  firstName: string | null;
  focusVisibility: Enums<"focus_visibility">;
  /** Chemin de la photo dans le stockage (null = pas de photo). */
  avatarPath: string | null;
  /** Identifiant @ (pour être ajouté en ami). */
  handle: string | null;
  /** Thème de couleurs du compte. */
  colorTheme: ColorTheme;
  /** Mode d'affichage du compte : Auto, Clair ou Sombre. */
  colorMode: ColorMode;
};

export const getMyProfile = cache(async (): Promise<MyProfile> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("first_name, focus_visibility, avatar_url, handle, color_theme, color_mode")
    .eq("id", user.id)
    .maybeSingle();
  return {
    id: user.id,
    email: user.email,
    firstName: data?.first_name ?? null,
    focusVisibility: data?.focus_visibility ?? "class",
    avatarPath: data?.avatar_url ?? null,
    handle: data?.handle ?? null,
    colorTheme: parseTheme(data?.color_theme),
    colorMode: parseMode(data?.color_mode),
  };
});

export const getMyPointsTotal = cache(async (): Promise<number> => {
  await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_points_total");
  return data ?? 0;
});

export type Appearance = { theme: ColorTheme; mode: ColorMode };

/**
 * Thème de couleurs et mode du compte, sans rediriger : null si personne n'est
 * connecté (lu par la coquille des pages connectées pour aligner l'appareil sur le compte).
 */
export const getMyAppearance = cache(async (): Promise<Appearance | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("color_theme, color_mode")
    .eq("id", user.id)
    .maybeSingle();
  if (error || !data) return null;
  return { theme: parseTheme(data.color_theme), mode: parseMode(data.color_mode) };
});
