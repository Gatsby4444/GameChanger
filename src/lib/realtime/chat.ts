"use client";

import { useEffect, useRef } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getBrowserClient } from "@/lib/supabase/browser";

// Écoute du chat d'une matière. La base annonce chaque nouveau message (ou
// suppression) sur le canal privé « chat:<salon> », réservé aux membres de la
// classe (règle d'accès en base). L'annonce ne porte aucun contenu : on relit
// les messages par la fonction de lecture, qui tient les droits.
// Au retour au premier plan (téléphone verrouillé, autre appli), on relit aussi :
// les annonces faites pendant l'absence ont pu être perdues.

export function useChatChanges(channelId: string, onChange: () => void): void {
  const callback = useRef(onChange);
  useEffect(() => {
    callback.current = onChange;
  });

  useEffect(() => {
    let supabase: ReturnType<typeof getBrowserClient>;
    try {
      supabase = getBrowserClient();
    } catch (error) {
      console.error("[chat]", error instanceof Error ? error.message : error);
      return;
    }
    let cancelled = false;
    let channel: RealtimeChannel | null = null;
    void (async () => {
      await supabase.realtime.setAuth();
      if (cancelled) return;
      channel = supabase.channel(`chat:${channelId}`, { config: { private: true } });
      channel.on("broadcast", { event: "change" }, () => callback.current()).subscribe();
    })();
    const onVisible = () => {
      if (document.visibilityState === "visible") callback.current();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [channelId]);
}
