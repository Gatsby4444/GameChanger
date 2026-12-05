# Base de données (PostgreSQL / Supabase) — règles et pièges payés

*Rassemblés le 2026-12-05 à partir de NeoVibe (pannes du 2026-08-11 et du
2026-08-12), Ducky, HappyLine et des sous-agents de NeoVibe. Skills associés :
`supabase`, `supabase-postgres-best-practices`.*

## Principes d'architecture

- **La logique sensible vit en base ou au serveur**, jamais dans le client : avec
  Supabase, des fonctions Postgres (RPC) qui vérifient l'autorisation **en interne** ;
  les clients n'écrivent pas en direct dans les tables qu'une RPC gouverne (la porte
  directe se ferme).
- **RLS strict dès la création de chaque table.** Un utilisateur ne voit que ses
  données ; le personnel que celles de sa structure.
- **Le temps réel respecte la RLS** : chaque client ne reçoit que ce qu'il peut lire ;
  ce qui est sensible (la position des autres) se recalcule par RPC.
- **Les droits viennent d'une seule table** (ex. `public.user_roles` + enum), lue par
  des fonctions d'aide (`private.has_role(...)`), jamais d'une colonne recopiée.
- **Les montants en centimes entiers** (`bigint`), jamais en flottant.
- **Une migration livrée ne se modifie plus** ; l'état réel se lit **en base**, pas
  dans les migrations (elles se redéfinissent entre elles).

## Pièges déjà payés

1. **Une fonction citée dans une politique RLS doit être exécutable par le rôle qui
   interroge** (`authenticated` sur Supabase). Une politique s'évalue avec les droits
   de celui qui interroge. Révoquer l'exécution d'une fonction du schéma `private` ne
   protège de rien (ce schéma n'est pas exposé par PostgREST) et casse toutes les
   politiques qui s'en servent. « Révoquer les fonctions `SECURITY DEFINER` » ne vaut
   que pour le schéma **`public`**, le seul joignable sur `/rest/v1/rpc/`.
2. **Une clé étrangère est aussi un chemin de jointure pour le client.** PostgREST
   résout les jointures par le **nom de la contrainte** (`profiles!stories_owner_id_fkey(*)`).
   En reconstruisant une table, **relever les contraintes de l'ancienne** au lieu de
   les réécrire de mémoire.
3. **`CASCADE` ne suit que les dépendances déclarées.** Le corps d'une fonction SQL
   (`AS $$ … $$`) est du **texte**, réanalysé à l'exécution : une fonction survit à la
   table qu'elle interroge, et la politique qui l'appelle lui survit à son tour.
   *(NeoVibe : une table supprimée la veille, et toute lecture d'une autre table
   échouait en `42P01`.)*
4. **Les vues contournent la RLS**, sauf `with (security_invoker = true)`.
5. **Le propriétaire d'une table n'est pas soumis à la RLS** : l'app ne se connecte
   jamais avec ce rôle (réservé aux migrations).
6. **Un `UPDATE` exige aussi une politique `SELECT`** ; une politique `UPDATE` exige
   `using` ET `with check`.
7. **Une fonction `security definer` saute les règles d'accès** : ses propres
   vérifications sont les seules. Une règle qui doit valoir pour **tous** les chemins
   se pose dans un **déclencheur**.
8. **Une colonne modifiable est une décision** : `grant update (col1, col2)` sur les
   seules colonnes que l'app modifie.
9. **Une tâche planifiée (`pg_cron`) qui échoue est silencieuse** : lire
   `cron.job_run_details`.
10. **La Supabase CLI peut être bloquée par Windows Defender** : appliquer le schéma
    par l'API Management (script) plutôt que par la CLI.

## Lire ce que fait VRAIMENT la base

```sql
-- le corps réel d'une fonction
select pg_get_functiondef('public.nom(args)'::regprocedure);
-- les fonctions qui mentionnent un nom (le CASCADE ne les voit pas)
select n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where p.prosrc ilike '%nom%';
-- les règles d'accès
select * from pg_policies where tablename = '…';        -- colonnes qual et with_check
-- les déclencheurs
select tgname, pg_get_triggerdef(oid) from pg_trigger where tgrelid = 'public.t'::regclass;
-- vues, clés étrangères, droits
select viewname, definition from pg_views where definition ilike '%nom%';
select conname, pg_get_constraintdef(oid) from pg_constraint where contype = 'f';
select * from information_schema.column_privileges where table_name = '…';
-- tâches planifiées
select * from cron.job;  select * from cron.job_run_details order by start_time desc limit 20;
```

**Dérouler chaque appel jusqu'au bout** : une fonction qui en appelle une autre n'est
comprise que quand on a lu la seconde.

## Reproduire sous l'identité d'un utilisateur (Supabase), sans rien modifier

```sql
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"<uuid>","role":"authenticated"}';
-- la requête que l'app (ou un client malveillant) enverrait
rollback;
```

- Identités **réelles**, trouvées en base, choisies pour que le cas soit juste (un
  non-ami, un suspendu, un inconnu…).
- **Toujours entre `begin;` et `rollback;`**, jamais de `commit`.
- ⚠️ Une écriture qui ne vise **aucune ligne** passe pour « acceptée » : viser une
  ligne qui existe et compter les lignes touchées (`returning`).
- Une panne n'est reproduite que si l'on obtient **la même erreur ou le même résultat
  faux** que celui constaté. « Plausible » n'est pas « reproduit ».

### Plusieurs essais d'un coup

```sql
begin;
create temp table out(n serial, cas text, attendu text, resultat text) on commit drop;
create or replace function pg_temp.essai(p_cas text, p_attendu text, p_sql text)
returns void language plpgsql as $f$
begin
  execute p_sql;
  insert into out(cas, attendu, resultat) values (p_cas, p_attendu, 'accepté');
exception when others then
  insert into out(cas, attendu, resultat) values (p_cas, p_attendu, 'refusé : ' || sqlerrm);
end $f$;
-- select pg_temp.essai('un non-membre écrit dans le groupe', 'refusé', $$insert into … $$);
select * from out order by n;
rollback;
```

## Inventaire avant suppression (les deux sens)

Pour un nom, chercher **toutes ses formes** : `snake_case` (base) et `camelCase`
(code), les chaînes (`.from('table')`, `.rpc('fonction')`), les jointures par nom de
contrainte (`!table_colonne_fkey`), les clés de préférences, noms de fichiers et de
coffres de stockage. Balayer : code client, code serveur, **base réelle** (fonctions,
politiques des schémas `public` et `storage`, déclencheurs, vues, cron, clés
étrangères, droits), scripts SQL. Les migrations sont de l'historique : classer leurs
occurrences à part. Sous-agent : `cartographe`.
