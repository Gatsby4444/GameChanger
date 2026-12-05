import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import type { Enums } from "@/lib/supabase/database.types";

export type MyProfile = {
  id: string;
  email: string | null;
  firstName: string | null;
  focusVisibility: Enums<"focus_visibility">;
};

export const getMyProfile = cache(async (): Promise<MyProfile> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("first_name, focus_visibility")
    .eq("id", user.id)
    .maybeSingle();
  return {
    id: user.id,
    email: user.email,
    firstName: data?.first_name ?? null,
    focusVisibility: data?.focus_visibility ?? "class",
  };
});

export const getMyPointsTotal = cache(async (): Promise<number> => {
  await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_points_total");
  return data ?? 0;
});
