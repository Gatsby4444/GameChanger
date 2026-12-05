import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { anthropicEnv } from "@/lib/env";

let client: Anthropic | null = null;

/** Client Anthropic, côté serveur uniquement (la clé ne quitte jamais le serveur). */
export function getAnthropic(): Anthropic {
  if (!client) {
    client = new Anthropic({ apiKey: anthropicEnv().ANTHROPIC_API_KEY, maxRetries: 2 });
  }
  return client;
}

export function aiModel(): string {
  return anthropicEnv().ANTHROPIC_MODEL;
}

/** Petit modèle rapide : filtre hors sujet, titres de modules, suggestions de séance. */
export function fastModel(): string {
  return anthropicEnv().ANTHROPIC_FAST_MODEL;
}

/**
 * Si le modèle principal refuse une requête (filtres de sécurité), l'API la
 * relance elle-même sur un modèle de repli adapté. Rare pour des notes de cours.
 */
export const FALLBACK: Pick<Anthropic.Beta.MessageCreateParams, "betas" | "fallbacks"> = {
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default",
};
