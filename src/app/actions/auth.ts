"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/rules/redirect";
import { fail, ok, type ActionResult, type ErrorCode } from "@/lib/errors";
import { requireUser } from "@/lib/auth";
import { FocusVisibilityInput } from "@/lib/validation";
import { AVATAR_BUCKET } from "@/config/app";
import { invalidateAfterWrite } from "./_shared";
import { rememberMode, rememberTheme, rememberThemeOfCurrentUser } from "@/lib/theme-cookie";
import { isColorMode, isColorTheme } from "@/lib/rules/themes";

const Credentials = z.object({
  email: z.email().max(200),
  password: z.string().min(8).max(200),
  next: z.string().max(500).optional(),
});

const SignUp = Credentials.extend({ firstName: z.string().trim().min(1).max(40) });

function authErrorCode(code: string | undefined): ErrorCode {
  switch (code) {
    case "invalid_credentials":
      return "invalid_credentials";
    case "user_already_exists":
    case "email_exists":
      return "email_taken";
    case "weak_password":
      return "weak_password";
    case "email_not_confirmed":
      return "email_not_confirmed";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "rate_limited";
    default:
      console.error("[auth]", code);
      return "unknown";
  }
}

function callbackUrl(next: string): string {
  const url = new URL("/auth/callback", publicEnv().NEXT_PUBLIC_SITE_URL);
  url.searchParams.set("next", next);
  return url.toString();
}

export type SignUpResult = ActionResult<{ needsConfirmation: boolean }> | null;

export async function signUpAction(_prev: SignUpResult, formData: FormData): Promise<SignUpResult> {
  const parsed = SignUp.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return fail(
      parsed.error.issues.some((issue) => issue.path[0] === "password")
        ? "weak_password"
        : "invalid_input",
    );
  }
  const next = safeNextPath(parsed.data.next);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { first_name: parsed.data.firstName }, emailRedirectTo: callbackUrl(next) },
  });
  if (error) return fail(authErrorCode(error.code));
  if (data.session) {
    await rememberThemeOfCurrentUser();
    redirect(next);
  }
  return ok({ needsConfirmation: true });
}

export type SignInResult = ActionResult | null;

export async function signInAction(_prev: SignInResult, formData: FormData): Promise<SignInResult> {
  const parsed = Credentials.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("invalid_credentials");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return fail(authErrorCode(error.code));
  await rememberThemeOfCurrentUser();
  redirect(safeNextPath(parsed.data.next));
}

export async function googleSignInAction(formData: FormData): Promise<void> {
  const next = safeNextPath(String(formData.get("next") ?? ""));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(next) },
  });
  if (error || !data.url) {
    console.error("[auth] google", error?.code);
    redirect("/login?erreur=google");
  }
  redirect(data.url);
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

const FirstName = z.object({
  firstName: z.string().trim().min(1).max(40),
  next: z.string().max(500).optional(),
});

export type ProfileResult = ActionResult | null;

/** Enregistre le prénom ; s'il vient de l'écran d'accueil, continue vers la page demandée. */
export async function updateFirstNameAction(
  _prev: ProfileResult,
  formData: FormData,
): Promise<ProfileResult> {
  const user = await requireUser();
  const parsed = FirstName.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ first_name: parsed.data.firstName })
    .eq("id", user.id);
  if (error) return fail("unknown");
  invalidateAfterWrite();
  if (parsed.data.next !== undefined) redirect(safeNextPath(parsed.data.next));
  return ok(undefined);
}

export async function setFocusVisibilityAction(value: string): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = FocusVisibilityInput.safeParse(value);
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ focus_visibility: parsed.data })
    .eq("id", user.id);
  if (error) return fail("unknown");
  invalidateAfterWrite();
  return ok(undefined);
}

/** Thème de couleurs : enregistré sur le compte, puis recopié sur cet appareil. */
export async function setColorThemeAction(value: string): Promise<ActionResult> {
  const user = await requireUser();
  if (!isColorTheme(value)) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ color_theme: value })
    .eq("id", user.id);
  if (error) return fail("unknown");
  await rememberTheme(value);
  return ok(undefined);
}

/** Mode d'affichage (Auto, Clair, Sombre) : enregistré sur le compte, puis recopié ici. */
export async function setColorModeAction(value: string): Promise<ActionResult> {
  const user = await requireUser();
  if (!isColorMode(value)) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ color_mode: value }).eq("id", user.id);
  if (error) return fail("unknown");
  await rememberMode(value);
  return ok(undefined);
}

/**
 * Photo de profil : le navigateur a déjà déposé le fichier dans SON dossier du
 * stockage (la base refuse tout autre dossier) ; on l'enregistre sur le profil
 * et on efface l'ancienne. `path` null : retirer la photo.
 */
export async function setAvatarAction(path: string | null): Promise<ActionResult> {
  const user = await requireUser();
  const pattern = new RegExp(`^${user.id}/[0-9a-f-]{36}\.jpg$`);
  if (path !== null && !pattern.test(path)) return fail("invalid_input");
  const supabase = await createClient();
  if (path !== null) {
    const { data: listed } = await supabase.storage
      .from(AVATAR_BUCKET)
      .list(user.id, { limit: 100 });
    if (!(listed ?? []).some((file) => `${user.id}/${file.name}` === path)) {
      return fail("upload_failed");
    }
  }
  const { data: before } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("id", user.id)
    .maybeSingle();
  const { error } = await supabase.from("profiles").update({ avatar_url: path }).eq("id", user.id);
  if (error) return fail("unknown");
  const old = before?.avatar_url;
  if (old && old !== path) await supabase.storage.from(AVATAR_BUCKET).remove([old]);
  invalidateAfterWrite();
  return ok(undefined);
}
