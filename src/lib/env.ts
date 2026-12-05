import { z } from "zod";

// Lecture des variables d'environnement, validées au moment où on en a besoin
// (pas à l'import : le build doit passer même sans .env.local).

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  NEXT_PUBLIC_SITE_URL: z.url(),
});

const serviceSchema = z.object({ SUPABASE_SERVICE_ROLE_KEY: z.string().min(20) });

const anthropicSchema = z.object({
  ANTHROPIC_API_KEY: z.string().min(20),
  ANTHROPIC_MODEL: z.string().min(3),
  /** Petit modèle rapide et bon marché : filtre, titres, suggestions. */
  ANTHROPIC_FAST_MODEL: z.string().min(3),
});

export type PublicEnv = z.infer<typeof publicSchema>;

function describe(error: z.ZodError): string {
  const names = [...new Set(error.issues.map((issue) => issue.path.join(".")))];
  return `Variables d'environnement manquantes ou invalides : ${names.join(", ")}. Voir .env.example.`;
}

/** Variables publiques (envoyées au navigateur). Écrites en toutes lettres pour que Next les intègre. */
export function publicEnv(): PublicEnv {
  const parsed = publicSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  });
  if (!parsed.success) throw new Error(describe(parsed.error));
  return parsed.data;
}

/** Clé de service Supabase (contourne la RLS) : serveur uniquement. */
export function supabaseServiceKey(): string {
  const parsed = serviceSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
  if (!parsed.success) throw new Error(describe(parsed.error));
  return parsed.data.SUPABASE_SERVICE_ROLE_KEY;
}

/** Clé et modèle Anthropic : serveur uniquement. */
export function anthropicEnv(): z.infer<typeof anthropicSchema> {
  const parsed = anthropicSchema.safeParse({
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
    ANTHROPIC_FAST_MODEL: process.env.ANTHROPIC_FAST_MODEL || "claude-haiku-5-5",
  });
  if (!parsed.success) throw new Error(describe(parsed.error));
  return parsed.data;
}

/** Quota de questions au chat par élève et par jour (source unique de cette valeur). */
export function aiDailyQuestionLimit(defaultValue: number): number {
  const parsed = z.coerce.number().int().min(1).max(1000).safeParse(process.env.AI_DAILY_QUESTIONS);
  return parsed.success ? parsed.data : defaultValue;
}
