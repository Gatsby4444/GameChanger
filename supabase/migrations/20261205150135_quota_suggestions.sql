-- =============================================================================
-- Petits usages de l'IA comptés par élève et par jour (heure de Paris), avec un
-- plafond fixé par le serveur : aujourd'hui la suggestion de séance au dépôt
-- d'une fiche. Écrit par le serveur seul (clé de service).
-- =============================================================================
create type public.ai_usage_kind as enum ('session_suggestion');

create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.ai_usage_kind not null,
  created_at timestamptz not null default now()
);
create index ai_usage_user_day_idx on public.ai_usage (user_id, kind, created_at);

alter table public.ai_usage enable row level security;
-- Aucune politique : ni lecture ni écriture pour les élèves.
grant all on public.ai_usage to service_role;

-- Enregistre un usage seulement s'il reste du quota aujourd'hui. Vrai si accordé.
create function public.consume_ai_usage(p_user_id uuid, p_kind public.ai_usage_kind, p_daily_limit integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || p_kind::text, 2));
  select count(*) into v_count from public.ai_usage
  where user_id = p_user_id and kind = p_kind and created_at >= private.day_start(now());
  if v_count >= p_daily_limit then
    return false;
  end if;
  insert into public.ai_usage (user_id, kind) values (p_user_id, p_kind);
  return true;
end;
$$;

revoke all on function public.consume_ai_usage(uuid, public.ai_usage_kind, integer) from public, anon, authenticated;
grant execute on function public.consume_ai_usage(uuid, public.ai_usage_kind, integer) to service_role;
