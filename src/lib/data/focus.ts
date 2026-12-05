import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";

export type OpenFocusSession = {
  id: string;
  groupId: string;
  channelId: string | null;
  startedAt: string;
  lastHeartbeatAt: string;
};

/** Session de focus encore ouverte (page rechargée pendant un focus). */
export const getOpenFocusSession = cache(async (): Promise<OpenFocusSession | null> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("focus_sessions")
    .select("id, group_id, channel_id, started_at, last_heartbeat_at")
    .eq("user_id", user.id)
    .is("ended_at", null)
    .maybeSingle();
  return data
    ? {
        id: data.id,
        groupId: data.group_id,
        channelId: data.channel_id,
        startedAt: data.started_at,
        lastHeartbeatAt: data.last_heartbeat_at,
      }
    : null;
});
