-- =============================================================================
-- V1.1 étape 6 — Modules de questions partagés.
--
-- Une conversation avec l'IA devient un « module » (ai_threads) : un fil par élève
-- et par question, titré par l'IA, visible par la classe par défaut (l'auteur peut
-- le rendre privé), anonyme si l'auteur le choisit, masquable par un admin.
--
-- Règle d'accès, énoncée positivement : les élèves n'ont AUCUN droit direct sur
-- ai_threads, ai_messages et ai_thread_useful. Ils lisent et agissent par les
-- fonctions de ce fichier, qui ne renvoient jamais l'identité de l'auteur d'un
-- module anonyme (seulement « est-ce le mien ? »). Le serveur (clé de service)
-- écrit les questions, les réponses et les titres.
-- =============================================================================

create table public.ai_threads (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  session_id uuid not null references public.sessions (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  -- Titre donné par l'IA ; null tant qu'il n'existe pas (l'écran montre la 1re question).
  title text check (title is null or char_length(title) between 1 and 120),
  shared boolean not null default true,
  anonymous boolean not null default false,
  -- Masqué pour la classe par un admin (l'auteur et les admins le voient encore).
  hidden_at timestamptz,
  -- « Continuer de mon côté » : module d'origine, recopié dans celui-ci.
  forked_from uuid references public.ai_threads (id) on delete set null,
  created_at timestamptz not null default now()
);
create index ai_threads_session_idx on public.ai_threads (session_id);
create index ai_threads_author_idx on public.ai_threads (author_id);
create index ai_threads_group_idx on public.ai_threads (group_id);
create index ai_threads_forked_idx on public.ai_threads (forked_from);

create trigger ai_threads_set_group
  before insert on public.ai_threads
  for each row execute function private.set_group_from_session();

-- « Utile » : un par élève et par module, jamais sur son propre module.
create table public.ai_thread_useful (
  thread_id uuid not null references public.ai_threads (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (thread_id, user_id)
);
create index ai_thread_useful_user_idx on public.ai_thread_useful (user_id);

-- Chaque message appartient à un module. is_copy : message recopié par
-- « Continuer de mon côté » (il ne compte pas dans le quota de celui qui continue).
alter table public.ai_messages
  add column thread_id uuid references public.ai_threads (id) on delete cascade,
  add column is_copy boolean not null default false;

-- Les conversations existantes deviennent des modules PRIVÉS : elles ont été
-- écrites quand la règle disait « privé » (PLAN V1.1, validé par Jay).
insert into public.ai_threads (session_id, author_id, shared, created_at)
select session_id, user_id, false, min(created_at)
from public.ai_messages
group by session_id, user_id;

update public.ai_messages m
set thread_id = t.id
from public.ai_threads t
where t.session_id = m.session_id and t.author_id = m.user_id;

alter table public.ai_messages alter column thread_id set not null;
create index ai_messages_thread_id_idx on public.ai_messages (thread_id, created_at);

-- La séance d'un message est celle de son module (une seule source).
create function private.set_session_from_thread()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select t.session_id into new.session_id from public.ai_threads t where t.id = new.thread_id;
  if new.session_id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return new;
end;
$$;

-- Nommé pour passer AVANT ai_messages_set_group (les déclencheurs d'un même
-- moment s'exécutent par ordre alphabétique) : la classe se déduit de la séance.
create trigger ai_messages_a_session_from_thread
  before insert on public.ai_messages
  for each row execute function private.set_session_from_thread();

-- -----------------------------------------------------------------------------
-- Accès : aucun droit direct pour les élèves.
-- -----------------------------------------------------------------------------
drop policy ai_messages_select_own on public.ai_messages;
revoke all on public.ai_messages from anon, authenticated;
revoke all on public.ai_threads, public.ai_thread_useful from public, anon, authenticated;
alter table public.ai_threads enable row level security;
alter table public.ai_thread_useful enable row level security;
grant all on public.ai_threads, public.ai_thread_useful to service_role;

-- Qui peut lire un module : un membre de la classe, si c'est le sien, ou s'il est
-- partagé et non masqué ; un admin voit aussi les modules partagés masqués (pour
-- pouvoir les réafficher). Un module privé n'est lisible que par son auteur.
create function private.can_read_thread(
  p_group_id uuid, p_author_id uuid, p_shared boolean, p_hidden_at timestamptz
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_member(p_group_id) and (
    p_author_id = (select auth.uid())
    or (p_shared and (p_hidden_at is null or private.is_admin(p_group_id)))
  )
$$;

-- -----------------------------------------------------------------------------
-- Lecture
-- -----------------------------------------------------------------------------

-- Modules lisibles d'une séance. Avec p_words : seulement ceux dont le titre ou
-- les questions contiennent au moins un des mots (sans accents ni majuscules),
-- les plus pertinents d'abord. author_name est toujours null pour un module anonyme.
create function public.list_session_threads(p_session_id uuid, p_words text[] default null)
returns table (
  id uuid,
  title text,
  first_question text,
  is_mine boolean,
  author_name text,
  shared boolean,
  anonymous boolean,
  hidden boolean,
  forked boolean,
  question_count integer,
  useful_count integer,
  useful_by_me boolean,
  last_activity_at timestamptz,
  matches integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with words as (
    select distinct cleaned.w
    from (
      select regexp_replace(private.search_key(x), '[^[:alnum:]]', '', 'g') as w
      from unnest(coalesce(p_words, '{}'::text[])) as x
    ) cleaned
    where char_length(cleaned.w) >= 2
    limit 12
  ),
  visible as (
    select t.*
    from public.ai_threads t
    where t.session_id = p_session_id
      and private.can_read_thread(t.group_id, t.author_id, t.shared, t.hidden_at)
  ),
  stats as (
    select
      v.id as thread_id,
      (count(*) filter (where m.role = 'user'))::integer as question_count,
      max(m.created_at) as last_activity_at,
      (array_agg(m.content order by m.created_at) filter (where m.role = 'user'))[1] as first_question,
      private.search_key(
        coalesce(v.title, '') || ' ' ||
        coalesce(string_agg(m.content, ' ') filter (where m.role = 'user'), '')
      ) as haystack
    from visible v
    join public.ai_messages m on m.thread_id = v.id
    group by v.id, v.title
  ),
  scored as (
    select s.*,
      (select count(*) from words where position(words.w in s.haystack) > 0)::integer as matches
    from stats s
  )
  select
    v.id,
    v.title,
    left(sc.first_question, 300),
    v.author_id = (select auth.uid()),
    case when v.anonymous then null else p.first_name end,
    v.shared,
    v.anonymous,
    v.hidden_at is not null,
    v.forked_from is not null,
    sc.question_count,
    (select count(*) from public.ai_thread_useful u where u.thread_id = v.id)::integer,
    exists (
      select 1 from public.ai_thread_useful u
      where u.thread_id = v.id and u.user_id = (select auth.uid())
    ),
    sc.last_activity_at,
    sc.matches
  from visible v
  join scored sc on sc.thread_id = v.id
  left join public.profiles p on p.id = v.author_id
  where p_words is null or cardinality(p_words) = 0 or sc.matches > 0
  order by 14 desc, 11 desc, 13 desc
  limit 60
$$;

-- Messages d'un module lisible (rien sinon).
create function public.get_thread_messages(p_thread_id uuid)
returns table (id uuid, role public.ai_role, content text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.role, m.content, m.created_at
  from public.ai_threads t
  join public.ai_messages m on m.thread_id = t.id
  where t.id = p_thread_id
    and private.can_read_thread(t.group_id, t.author_id, t.shared, t.hidden_at)
  order by m.created_at, case m.role when 'user' then 0 else 1 end
  limit 400
$$;

-- -----------------------------------------------------------------------------
-- Actions des élèves
-- -----------------------------------------------------------------------------

-- Partage et anonymat : l'auteur seul.
create function public.set_thread_visibility(p_thread_id uuid, p_shared boolean, p_anonymous boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.ai_threads t
  set shared = p_shared, anonymous = p_anonymous
  where t.id = p_thread_id
    and t.author_id = (select auth.uid())
    and private.is_member(t.group_id);
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- « Utile » : ajoute ou retire. Renvoie vrai si le module est maintenant marqué.
create function public.toggle_thread_useful(p_thread_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_thread public.ai_threads;
  v_me uuid := (select auth.uid());
begin
  select * into v_thread from public.ai_threads where id = p_thread_id;
  if not found
     or not private.can_read_thread(v_thread.group_id, v_thread.author_id, v_thread.shared, v_thread.hidden_at) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_thread.author_id = v_me then
    raise exception 'cannot_mark_own_thread' using errcode = '22023';
  end if;
  delete from public.ai_thread_useful u where u.thread_id = p_thread_id and u.user_id = v_me;
  if found then
    return false;
  end if;
  insert into public.ai_thread_useful (thread_id, user_id) values (p_thread_id, v_me);
  return true;
end;
$$;

-- Masquer / réafficher un module partagé pour la classe : admin seul.
create function public.set_thread_hidden(p_thread_id uuid, p_hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group uuid;
begin
  select t.group_id into v_group from public.ai_threads t where t.id = p_thread_id and t.shared;
  if v_group is null or not private.is_member(v_group) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if not private.is_admin(v_group) then
    raise exception 'not_group_admin' using errcode = '42501';
  end if;
  update public.ai_threads t
  set hidden_at = case when p_hidden then coalesce(t.hidden_at, now()) else null end
  where t.id = p_thread_id;
end;
$$;

-- « Continuer de mon côté » : recopie un module lisible dans un nouveau module
-- à moi, PRIVÉ (sinon la classe verrait deux fois le même fil ; je peux le
-- partager ensuite). Les questions recopiées ne comptent pas dans mon quota.
create function public.fork_thread(p_thread_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source public.ai_threads;
  v_me uuid := (select auth.uid());
  v_new uuid;
begin
  select * into v_source from public.ai_threads where id = p_thread_id;
  if not found
     or not private.can_read_thread(v_source.group_id, v_source.author_id, v_source.shared, v_source.hidden_at) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_source.author_id = v_me then
    raise exception 'cannot_fork_own_thread' using errcode = '22023';
  end if;
  insert into public.ai_threads (session_id, author_id, title, shared, forked_from)
  values (v_source.session_id, v_me, v_source.title, false, v_source.id)
  returning id into v_new;
  insert into public.ai_messages (thread_id, session_id, user_id, role, content, is_copy, created_at)
  select v_new, m.session_id, v_me, m.role, m.content, true, m.created_at
  from public.ai_messages m
  where m.thread_id = p_thread_id;
  return v_new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Serveur : poser une question (quota du jour, création du module au besoin).
-- Remplace consume_ai_question(uuid, uuid, text, integer).
-- -----------------------------------------------------------------------------
drop function public.consume_ai_question(uuid, uuid, text, integer);

-- Enregistre la question seulement s'il reste du quota aujourd'hui (heure de
-- Paris). p_thread_id null = nouveau module (avec p_shared / p_anonymous) ;
-- sinon le module doit être à l'élève et dans cette séance. Aucune ligne
-- renvoyée = quota atteint.
create function public.consume_ai_question(
  p_user_id uuid,
  p_session_id uuid,
  p_thread_id uuid,
  p_content text,
  p_daily_limit integer,
  p_shared boolean,
  p_anonymous boolean
)
returns table (message_id uuid, thread_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_count integer;
  v_thread uuid := p_thread_id;
  v_message uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 1));
  if v_thread is not null and not exists (
    select 1 from public.ai_threads t
    where t.id = v_thread and t.author_id = p_user_id and t.session_id = p_session_id
  ) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select count(*) into v_count from public.ai_messages m
  where m.user_id = p_user_id and m.role = 'user' and not m.is_copy
    and m.created_at >= private.day_start(now());
  if v_count >= p_daily_limit then
    return;
  end if;
  if v_thread is null then
    insert into public.ai_threads (session_id, author_id, shared, anonymous)
    values (p_session_id, p_user_id, p_shared, p_anonymous)
    returning id into v_thread;
  end if;
  insert into public.ai_messages (thread_id, session_id, user_id, role, content)
  values (v_thread, p_session_id, p_user_id, 'user', p_content)
  returning id into v_message;
  message_id := v_message;
  thread_id := v_thread;
  return next;
end;
$$;

-- Questions restantes aujourd'hui (les élèves n'ont plus d'accès direct aux
-- messages : la fonction lit pour eux, seulement leurs propres questions).
create or replace function public.ai_questions_left(p_daily_limit integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(0, p_daily_limit - count(*))::integer from public.ai_messages m
  where m.user_id = (select auth.uid()) and m.role = 'user' and not m.is_copy
    and m.created_at >= private.day_start(now())
$$;

-- Fusion de séances : les modules suivent leurs messages dans la séance cible.
create or replace function public.merge_sessions(p_source uuid, p_target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source_group uuid;
  v_target_group uuid;
begin
  select group_id into v_source_group from public.sessions where id = p_source;
  select group_id into v_target_group from public.sessions where id = p_target;
  if v_source_group is null or v_target_group is null or p_source = p_target then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;
  if v_source_group <> v_target_group or not private.is_admin(v_target_group) then
    raise exception 'not_group_admin' using errcode = '42501';
  end if;
  update public.notes set session_id = p_target where session_id = p_source;
  update public.ai_threads set session_id = p_target where session_id = p_source;
  update public.ai_messages set session_id = p_target where session_id = p_source;
  delete from public.sessions where id = p_source;
end;
$$;

-- -----------------------------------------------------------------------------
-- Droits d'exécution : chaque fonction est accordée explicitement.
-- -----------------------------------------------------------------------------
revoke all on function
  private.set_session_from_thread(),
  private.can_read_thread(uuid, uuid, boolean, timestamptz),
  public.list_session_threads(uuid, text[]),
  public.get_thread_messages(uuid),
  public.set_thread_visibility(uuid, boolean, boolean),
  public.toggle_thread_useful(uuid),
  public.set_thread_hidden(uuid, boolean),
  public.fork_thread(uuid),
  public.consume_ai_question(uuid, uuid, uuid, text, integer, boolean, boolean)
from public, anon, authenticated;

grant execute on function
  public.list_session_threads(uuid, text[]),
  public.get_thread_messages(uuid),
  public.set_thread_visibility(uuid, boolean, boolean),
  public.toggle_thread_useful(uuid),
  public.set_thread_hidden(uuid, boolean),
  public.fork_thread(uuid)
to authenticated;

grant execute on function
  public.consume_ai_question(uuid, uuid, uuid, text, integer, boolean, boolean)
to service_role;
