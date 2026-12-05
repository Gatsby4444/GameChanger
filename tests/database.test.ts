import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

// Rejoue toutes les migrations, le seed de démo et supabase/tests/verification.sql
// (droits, points, focus, quotas sous l'identité d'élèves fictifs) dans un
// Postgres en mémoire. Limite : l'environnement Supabase est imité
// (supabase/tests/supabase-stubs.sql) ; la vérification finale se fait sur la
// base de dev avec `npx supabase db query --remote --file supabase/tests/verification.sql`.

const root = new URL("../supabase/", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

async function freshDatabase(): Promise<PGlite> {
  const db = new PGlite({ extensions: { pg_trgm, unaccent, pgcrypto } });
  await db.exec(read("tests/supabase-stubs.sql"));
  const migrations = readdirSync(new URL("migrations/", root))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of migrations) await db.exec(read(`migrations/${file}`));
  return db;
}

describe("base de données (migrations rejouées dans PGlite)", () => {
  it("applique les migrations et le seed de démo", async () => {
    const db = await freshDatabase();
    await db.exec(read("seed.sql"));
    const { rows } = await db.query<{ notes: number; points: number }>(
      "select (select count(*)::int from public.notes) as notes, (select sum(points)::int from public.points_ledger) as points",
    );
    // 4 fiches texte, chacune lisible : 4 × 15 points.
    expect(rows[0]).toEqual({ notes: 4, points: 60 });
    await db.close();
  }, 60_000);

  it("respecte les règles de droits, de points, de focus et de quota", async () => {
    const db = await freshDatabase();
    const results = await db.exec(read("tests/verification.sql"));
    const last = results.filter((result) => result.rows.length > 0).at(-1);
    expect(last?.rows[0]).toEqual({ resultat: "TOUTES LES VÉRIFICATIONS PASSENT" });
    await db.close();
  }, 60_000);

  it("le seuil du cours IA : 3 fiches, ou polycopié + 1 fiche", async () => {
    const db = await freshDatabase();
    const { rows } = await db.query<{ a: number; b: number; c: number; d: number; e: number }>(
      `select private.course_missing_notes(0, 0) as a, private.course_missing_notes(2, 0) as b,
              private.course_missing_notes(3, 0) as c, private.course_missing_notes(1, 1) as d,
              private.course_missing_notes(2, 1) as e`,
    );
    expect(rows[0]).toEqual({ a: 3, b: 1, c: 0, d: 1, e: 0 });
    await db.close();
  }, 60_000);

  it("verrou de génération du cours : seuil, bail, 10 min, rien de nouveau", async () => {
    const db = await freshDatabase();
    await db.exec(read("seed.sql"));
    const s1 = "00000000-0000-4000-d000-000000000001"; // 3 fiches prêtes
    const s2 = "00000000-0000-4000-d000-000000000002"; // 1 fiche prête
    const claim = async (session: string, force = false) =>
      (
        await db.query<{ ok: boolean }>("select public.claim_course_generation($1, $2) as ok", [
          session,
          force,
        ])
      ).rows[0]?.ok;

    expect(await claim(s2)).toBe(false); // sous le seuil
    expect(await claim(s1)).toBe(true);
    expect(await claim(s1)).toBe(false); // génération en cours (bail)
    // Échec de la génération : un membre de la classe le voit (et seulement lui).
    await db.query("select public.release_course_generation($1, 'test_failure')", [s1]);
    const failedFor = async (userId: string) => {
      await db.exec(`set role authenticated; set request.jwt.claims = '{"sub":"${userId}"}';`);
      const { rows } = await db.query<{ failed: boolean }>(
        "select generation_failed as failed from public.session_course_progress($1)",
        [s1],
      );
      await db.exec("reset role; reset request.jwt.claims;");
      return rows[0]?.failed;
    };
    expect(await failedFor("00000000-0000-4000-a000-000000000001")).toBe(true);
    expect(await failedFor("00000000-0000-4000-a000-0000000000ff")).toBe(false);
    expect(await claim(s1)).toBe(false); // moins de 10 min
    await db.query(
      "select public.insert_ai_course($1, '{}'::jsonb, array(select id from public.notes where session_id = $1), 'test')",
      [s1],
    );
    await db.query(
      "update public.course_generation_state set last_started_at = now() - interval '11 minutes' where session_id = $1",
      [s1],
    );
    expect(await claim(s1)).toBe(false); // rien de nouveau depuis le dernier cours
    await db.query(
      "insert into public.notes (session_id, author_id, source, text_content) values ($1, '00000000-0000-4000-a000-000000000004', 'text', 'Nouvelle fiche arrivée après le cours généré.')",
      [s1],
    );
    expect(await claim(s1)).toBe(true); // nouvelle fiche + 10 min écoulées
    const versions = await db.query<{ v: number }>(
      "select max(version)::int as v from public.ai_courses where session_id = $1",
      [s1],
    );
    expect(versions.rows[0]?.v).toBe(1);
    await db.close();
  }, 60_000);

  it("quota des petits usages de l'IA : plafond du jour, réservé au serveur", async () => {
    const db = await freshDatabase();
    await db.exec(read("seed.sql"));
    const leo = "00000000-0000-4000-a000-000000000001";
    const consume = async () =>
      (
        await db.query<{ ok: boolean }>(
          "select public.consume_ai_usage($1, 'session_suggestion', 2) as ok",
          [leo],
        )
      ).rows[0]?.ok;
    expect(await consume()).toBe(true);
    expect(await consume()).toBe(true);
    expect(await consume()).toBe(false);
    await db.exec(`set role authenticated; set request.jwt.claims = '{"sub":"${leo}"}';`);
    await expect(
      db.query("select public.consume_ai_usage($1, 'session_suggestion', 1000)", [leo]),
    ).rejects.toThrow();
    await db.exec("reset role;");
    await db.close();
  }, 60_000);
  it("un élève change son prénom (déclencheur de mise en forme, droits de l'élève)", async () => {
    const db = await freshDatabase();
    await db.exec(read("seed.sql"));
    // Le seed a déjà fait tourner le déclencheur en administrateur : Postgres garde
    // ce calcul en mémoire et ne revérifie plus les droits. On l'oublie pour que
    // l'élève passe par le même chemin qu'une connexion neuve du site.
    await db.exec("discard plans;");
    const leo = "00000000-0000-4000-a000-000000000001";
    await db.exec(`set role authenticated; set request.jwt.claims = '{"sub":"${leo}"}';`);
    await db.query("update public.profiles set first_name = '  léo ' where id = $1", [leo]);
    await db.exec("reset role;");
    const { rows } = await db.query<{ first_name: string }>(
      "select first_name from public.profiles where id = $1",
      [leo],
    );
    expect(rows[0]?.first_name).toBe("Léo");
    await db.close();
  }, 60_000);
});
