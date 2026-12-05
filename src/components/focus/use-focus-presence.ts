"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getBrowserClient } from "@/lib/supabase/browser";

export type PresencePayload = {
  user_id: string;
  name: string;
  status: "focus";
  started_at: string;
  group_name: string;
  channel_label: string | null;
  /** Adresse signée (temporaire) de la photo de profil, ou null. */
  avatar_url?: string | null;
};

export type PresentStudent = PresencePayload & { groupIds: string[] };

function isPayload(value: unknown): value is PresencePayload {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.user_id === "string" &&
    typeof record.name === "string" &&
    record.status === "focus" &&
    typeof record.started_at === "string"
  );
}

/**
 * Écoute « qui est en focus » dans chacune de mes classes (Supabase Realtime
 * Presence, canaux privés « focus:<groupId> » réservés aux membres) et m'y
 * annonce seulement dans les classes `trackIn`. Quitter la page ou fermer
 * l'onglet me retire automatiquement.
 */
export function useFocusPresence(
  groupIds: readonly string[],
  userId: string,
  trackIn: readonly string[],
  payload: PresencePayload | null,
) {
  const channels = useRef(new Map<string, RealtimeChannel>());
  const [joined, setJoined] = useState<readonly string[]>([]);
  const [byGroup, setByGroup] = useState<Record<string, PresencePayload[]>>({});
  const groupsKey = groupIds.join(",");

  useEffect(() => {
    const ids = groupsKey ? groupsKey.split(",") : [];
    const map = channels.current;
    let cancelled = false;
    let supabase: ReturnType<typeof getBrowserClient>;
    try {
      supabase = getBrowserClient();
    } catch (error) {
      console.error("[presence]", error instanceof Error ? error.message : error);
      return;
    }

    void (async () => {
      await supabase.realtime.setAuth();
      if (cancelled) return;
      for (const groupId of ids) {
        const channel = supabase.channel(`focus:${groupId}`, {
          config: { private: true, presence: { key: userId } },
        });
        channel.on("presence", { event: "sync" }, () => {
          const state = channel.presenceState();
          const people = Object.values(state).flatMap((metas) =>
            (metas as unknown[]).filter(isPayload),
          );
          setByGroup((previous) => ({ ...previous, [groupId]: people }));
        });
        channel.subscribe((status) => {
          if (status === "SUBSCRIBED")
            setJoined((previous) =>
              previous.includes(groupId) ? previous : [...previous, groupId],
            );
        });
        map.set(groupId, channel);
      }
    })();

    return () => {
      cancelled = true;
      for (const channel of map.values()) void supabase.removeChannel(channel);
      map.clear();
      setJoined([]);
      setByGroup({});
    };
  }, [groupsKey, userId]);

  const trackKey = trackIn.join(",");
  const payloadKey = payload ? JSON.stringify(payload) : "";
  useEffect(() => {
    const targets = new Set(trackKey ? trackKey.split(",") : []);
    for (const groupId of joined) {
      const channel = channels.current.get(groupId);
      if (!channel) continue;
      if (payloadKey && targets.has(groupId))
        void channel.track(JSON.parse(payloadKey) as PresencePayload);
      else void channel.untrack();
    }
  }, [joined, trackKey, payloadKey]);

  // Un élève présent dans plusieurs classes n'apparaît qu'une fois.
  return useMemo(() => {
    const people = new Map<string, PresentStudent>();
    for (const [groupId, list] of Object.entries(byGroup)) {
      for (const person of list) {
        const existing = people.get(person.user_id);
        if (existing) existing.groupIds.push(groupId);
        else people.set(person.user_id, { ...person, groupIds: [groupId] });
      }
    }
    return [...people.values()].sort((a, b) => a.started_at.localeCompare(b.started_at));
  }, [byGroup]);
}
