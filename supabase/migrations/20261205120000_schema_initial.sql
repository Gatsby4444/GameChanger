-- =============================================================================
-- VBA — schéma initial (tables, types, index, fonctions d'aide privées)
--
-- Principes (CLAUDE.md) :
--   * trois provenances, trois rangements : ce que l'élève dépose (notes), ce que
--     l'IA propose (note_transcriptions, ai_courses, ai_messages) et ce que le
--     serveur calcule (points_ledger, durées de focus) vivent dans des tables
--     distinctes ;
--   * group_id est recopié sur les tables filles pour que la sécurité (RLS) soit
--     simple et rapide ; il est TOUJOURS posé par un déclencheur à partir du
--     parent, jamais fourni par le navigateur (voir la migration des fonctions).
-- =============================================================================

create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- Schéma non exposé par l'API : fonctions d'aide utilisées par les règles d'accès.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Types
-- -----------------------------------------------------------------------------
-- 'contacts' est prévu pour le niveau 2 (non proposé dans l'interface en V1).
create type public.focus_visibility as enum ('class', 'groups', 'nobody', 'contacts');
create type public.member_role as enum ('admin', 'member');
create type public.note_source as enum ('photo', 'pdf', 'text');
create type public.transcription_status as enum ('pending', 'ready', 'unreadable', 'failed');
create type public.ai_role as enum ('user', 'assistant');
create type public.points_reason as enum ('note_ready', 'thanks_received', 'focus');

-- -----------------------------------------------------------------------------
-- Fonctions d'aide pures (pas d'accès aux tables)
-- -----------------------------------------------------------------------------

-- Fuseau horaire de référence pour « aujourd'hui » (quotas, plafond de points,
-- focus du jour). Même valeur que APP_TIME_ZONE dans src/config/app.ts.
create function private.app_tz()
returns text
language sql
immutable
set search_path = ''
as $$ select 'Europe/Paris' $$;

-- Début du jour (minuit, heure de Paris) contenant l'instant donné.
create function private.day_start(p_at timestamptz)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select (date_trunc('day', p_at at time zone private.app_tz())) at time zone private.app_tz()
$$;

-- Clé de recherche : minuscules, sans accents (« Lycée » = « lycee »).
create function private.search_key(p_text text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$ select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(p_text, ''))) $$;

-- Premier segment d'un chemin « <uuid>/… » converti en uuid, ou null.
create function private.first_segment_uuid(p_path text, p_separator text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(p_path, p_separator, 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then split_part(p_path, p_separator, 1)::uuid
    else null
  end
$$;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text check (first_name is null or char_length(btrim(first_name)) between 1 and 40),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  focus_visibility public.focus_visibility not null default 'class',
  created_at timestamptz not null default now()
);

create table public.establishments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  city text not null check (char_length(btrim(city)) between 1 and 80),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index establishments_search_idx on public.establishments
  using gin ((private.search_key(name || ' ' || city)) extensions.gin_trgm_ops);
create index establishments_created_by_idx on public.establishments (created_by);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references public.establishments (id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  -- 6 caractères sans les ambigus 0/O/1/I ; affiché XXX-XXX.
  invite_code text not null unique check (invite_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  invite_token text not null unique check (char_length(invite_token) >= 20),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index groups_establishment_idx on public.groups (establishment_id);
create index groups_created_by_idx on public.groups (created_by, created_at);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members (user_id);

create table public.channels (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  position integer not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (group_id, name)
);
create index channels_group_idx on public.channels (group_id, position);
create index channels_created_by_idx on public.channels (created_by);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  channel_id uuid not null references public.channels (id) on delete cascade,
  session_date date not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index sessions_channel_idx on public.sessions (channel_id, session_date desc, created_at desc);
create index sessions_group_idx on public.sessions (group_id);
create index sessions_created_by_idx on public.sessions (created_by);

-- Ce que l'élève a déposé (provenance : utilisateur). Le polycopié du prof est
-- un drapeau, pas un type : un polycopié peut être une photo ou un PDF.
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  session_id uuid not null references public.sessions (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  source public.note_source not null,
  is_teacher_doc boolean not null default false,
  storage_paths text[] not null default '{}',
  page_count integer not null default 0 check (page_count between 0 and 20),
  text_content text check (text_content is null or char_length(text_content) between 20 and 50000),
  created_at timestamptz not null default now(),
  constraint notes_content_matches_source check (
    (source = 'text' and text_content is not null and cardinality(storage_paths) = 0)
    or (source <> 'text' and text_content is null and cardinality(storage_paths) between 1 and 20)
  )
);
create index notes_session_idx on public.notes (session_id, created_at);
create index notes_group_idx on public.notes (group_id);
create index notes_author_idx on public.notes (author_id);

-- Ce que l'IA a lu dans une fiche (provenance : IA). Écrit par le serveur seul.
create table public.note_transcriptions (
  note_id uuid primary key references public.notes (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  status public.transcription_status not null default 'pending',
  content_md text,
  model text,
  attempts integer not null default 0,
  error_code text,
  started_at timestamptz,
  updated_at timestamptz not null default now()
);
create index note_transcriptions_group_idx on public.note_transcriptions (group_id);

create table public.note_thanks (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (note_id, user_id)
);
create index note_thanks_group_idx on public.note_thanks (group_id);
create index note_thanks_user_idx on public.note_thanks (user_id);

-- Cours fusionné par l'IA (provenance : IA). Une ligne par version.
create table public.ai_courses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  session_id uuid not null references public.sessions (id) on delete cascade,
  version integer not null,
  payload jsonb not null,
  notes_count integer not null,
  note_ids uuid[] not null,
  model text not null,
  generated_at timestamptz not null default now(),
  unique (session_id, version)
);
create index ai_courses_group_idx on public.ai_courses (group_id);

-- Verrou et horodatage de génération du cours (serveur seul) : limite la
-- régénération à une fois toutes les 10 min et empêche deux générations en même temps.
create table public.course_generation_state (
  session_id uuid primary key references public.sessions (id) on delete cascade,
  last_started_at timestamptz,
  lease_until timestamptz,
  last_error text
);

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.ai_role not null,
  content text not null check (char_length(content) between 1 and 30000),
  created_at timestamptz not null default now()
);
create index ai_messages_thread_idx on public.ai_messages (user_id, session_id, created_at);
create index ai_messages_quota_idx on public.ai_messages (user_id, created_at) where role = 'user';
create index ai_messages_group_idx on public.ai_messages (group_id);
create index ai_messages_session_idx on public.ai_messages (session_id);

-- Sessions de focus. validated_seconds = temps couvert par des battements de
-- cœur (« heartbeats ») espacés de 60 s au plus, calculé par le serveur seul.
create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  channel_id uuid references public.channels (id) on delete set null,
  started_at timestamptz not null default now(),
  last_heartbeat_at timestamptz not null default now(),
  ended_at timestamptz,
  validated_seconds integer not null default 0 check (validated_seconds >= 0),
  points_awarded integer not null default 0 check (points_awarded >= 0)
);
-- Une seule session ouverte par élève.
create unique index focus_sessions_one_open_idx on public.focus_sessions (user_id) where ended_at is null;
create index focus_sessions_group_day_idx on public.focus_sessions (group_id, started_at);
create index focus_sessions_channel_idx on public.focus_sessions (channel_id);

-- Registre des points (provenance : calcul serveur). Le total se calcule, il ne
-- se stocke pas. Les références font disparaître les points avec leur cause
-- (fiche supprimée, merci retiré).
create table public.points_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  reason public.points_reason not null,
  points integer not null check (points between 1 and 100),
  note_id uuid references public.notes (id) on delete cascade,
  thanks_id uuid references public.note_thanks (id) on delete cascade,
  focus_session_id uuid references public.focus_sessions (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint points_ledger_reference check (
    (reason = 'note_ready' and note_id is not null)
    or (reason = 'thanks_received' and thanks_id is not null)
    or (reason = 'focus' and focus_session_id is not null)
  )
);
create unique index points_ledger_note_once_idx on public.points_ledger (note_id) where reason = 'note_ready';
create unique index points_ledger_thanks_once_idx on public.points_ledger (thanks_id) where reason = 'thanks_received';
create index points_ledger_user_day_idx on public.points_ledger (user_id, reason, created_at);
create index points_ledger_group_idx on public.points_ledger (group_id, created_at);
create index points_ledger_focus_idx on public.points_ledger (focus_session_id);

-- -----------------------------------------------------------------------------
-- Fonctions d'aide d'appartenance (utilisées par les règles d'accès).
-- security definer : elles lisent group_members sans repasser par sa propre RLS
-- (sinon récursion). Elles ne répondent que pour l'utilisateur connecté.
-- -----------------------------------------------------------------------------
create function private.is_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members m
    where m.group_id = p_group_id and m.user_id = (select auth.uid())
  )
$$;

create function private.is_admin(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members m
    where m.group_id = p_group_id and m.user_id = (select auth.uid()) and m.role = 'admin'
  )
$$;

-- Vrai si l'utilisateur connecté partage au moins un groupe avec p_user_id.
create function private.shares_group(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members a
    join public.group_members b on b.group_id = a.group_id
    where a.user_id = (select auth.uid()) and b.user_id = p_user_id
  )
$$;

revoke all on all functions in schema private from public;
grant execute on function private.is_member(uuid), private.is_admin(uuid), private.shares_group(uuid),
  private.app_tz(), private.day_start(timestamptz), private.search_key(text),
  private.first_segment_uuid(text, text)
  to authenticated, service_role;
