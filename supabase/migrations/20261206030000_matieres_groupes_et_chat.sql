-- =============================================================================
-- Matières avec groupe (A à Z), chat par matière, pastilles de nouveautés.
--
-- - Une matière peut porter un groupe (« Anglais · Groupe A ») : c'est un salon à
--   part, avec ses séances, ses fiches, son cours IA et son chat. Le nom affiché
--   est calculé par la base (display_name) : une seule source pour tous les écrans.
-- - Chat : toute la classe le LIT ; le REJOINDRE permet d'écrire et donne les
--   pastilles (point sur la matière, chiffre sur l'onglet Chat). Couper les
--   pastilles garde l'élève dans le chat, sans point.
-- - Les élèves n'ont aucun droit direct sur les tables du chat : fonctions SQL.
-- - Chaque message est annoncé PAR LA BASE sur le canal privé « chat:<salon> »
--   (realtime.send), lisible par les membres de la classe ; le navigateur relit
--   alors les messages par la fonction de lecture.
-- =============================================================================

-- ------------------------------------------------------------------ groupe A à Z
alter table public.channels
  add column section text check (section ~ '^[A-Z]$'),
  add column display_name text generated always as (
    case when section is null then name else name || ' · Groupe ' || section end
  ) stored;
alter table public.channels drop constraint channels_group_id_name_key;
alter table public.channels
  add constraint channels_group_name_section_key unique nulls not distinct (group_id, name, section);
grant insert (section) on public.channels to authenticated;
grant update (section) on public.channels to authenticated;

-- ------------------------------------------------------------------ chat
create table public.channel_chat_members (
  channel_id uuid not null references public.channels (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  joined_at timestamptz not null default now(),
  muted boolean not null default false,
  -- Ce que l'élève a déjà vu : messages du chat, fiches de la matière.
  chat_read_at timestamptz not null default now(),
  notes_seen_at timestamptz not null default now(),
  primary key (channel_id, user_id)
);
create index channel_chat_members_user_idx on public.channel_chat_members (user_id);
create index channel_chat_members_group_idx on public.channel_chat_members (group_id);

create table public.channel_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index channel_messages_channel_idx on public.channel_messages (channel_id, created_at desc);
create index channel_messages_author_idx on public.channel_messages (author_id, created_at);
create index channel_messages_group_idx on public.channel_messages (group_id);

alter table public.channel_chat_members enable row level security;
alter table public.channel_messages enable row level security;
revoke all on public.channel_chat_members, public.channel_messages from public, anon, authenticated;
grant all on public.channel_chat_members, public.channel_messages to service_role;

create function private.chat_messages_per_minute()
returns integer
language sql
immutable
set search_path = ''
as $$ select 20 $$;

-- Classe d'un salon, à partir du nom du canal temps réel « chat:<salon> ».
-- Appelée par une règle d'accès (droits de l'élève) : execute accordé (ERREURS P10).
create function private.chat_topic_group(p_topic text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.group_id from public.channels c
  where p_topic like 'chat:%' and c.id::text = substr(p_topic, 6)
$$;

create policy chat_broadcast_read on realtime.messages for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and (select realtime.topic()) like 'chat:%'
    and private.is_member(private.chat_topic_group((select realtime.topic())))
  );

-- La base annonce chaque nouveau message (ou suppression) sur le canal privé.
create function private.announce_chat_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_channel uuid := coalesce(new.channel_id, old.channel_id);
begin
  perform realtime.send(jsonb_build_object('channel_id', v_channel), 'change', 'chat:' || v_channel::text, true);
  return null;
end;
$$;
create trigger channel_messages_announce
  after insert or delete on public.channel_messages
  for each row execute function private.announce_chat_change();

-- ------------------------------------------------------------------ fonctions
create function public.join_channel_chat(p_channel_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group uuid;
begin
  select group_id into v_group from public.channels where id = p_channel_id;
  if v_group is null or not private.is_member(v_group) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into public.channel_chat_members (channel_id, user_id, group_id)
  values (p_channel_id, (select auth.uid()), v_group)
  on conflict do nothing;
end;
$$;

create function public.leave_channel_chat(p_channel_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.channel_chat_members
  where channel_id = p_channel_id and user_id = (select auth.uid())
$$;

create function public.set_channel_chat_muted(p_channel_id uuid, p_muted boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.channel_chat_members set muted = p_muted
  where channel_id = p_channel_id and user_id = (select auth.uid());
  if not found then
    raise exception 'chat_not_joined' using errcode = 'P0002';
  end if;
end;
$$;

-- L'élève a vu la matière (fiches) ou son chat : la pastille s'éteint.
create function public.mark_channel_seen(p_channel_id uuid, p_chat boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.channel_chat_members
  set chat_read_at = case when p_chat then now() else chat_read_at end,
      notes_seen_at = case when p_chat then notes_seen_at else now() end
  where channel_id = p_channel_id and user_id = (select auth.uid())
$$;

-- État des matières d'une classe pour l'élève : rejoint, coupé, nouveautés.
create function public.list_channel_status(p_group_id uuid)
returns table (
  channel_id uuid,
  joined boolean,
  muted boolean,
  chat_members integer,
  has_new boolean,
  unread_messages integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id)
  select
    c.id,
    m.user_id is not null,
    coalesce(m.muted, false),
    (select count(*) from public.channel_chat_members x where x.channel_id = c.id)::integer,
    m.user_id is not null and not m.muted and (
      exists (
        select 1 from public.notes n
        join public.sessions s on s.id = n.session_id
        where s.channel_id = c.id and n.created_at > m.notes_seen_at
          and n.author_id <> (select id from me)
      )
      or exists (
        select 1 from public.channel_messages cm
        where cm.channel_id = c.id and cm.created_at > m.chat_read_at
          and cm.author_id <> (select id from me)
      )
    ),
    case when m.user_id is null then 0 else (
      select count(*) from public.channel_messages cm
      where cm.channel_id = c.id and cm.created_at > m.chat_read_at
        and cm.author_id <> (select id from me)
    )::integer end
  from public.channels c
  left join public.channel_chat_members m
    on m.channel_id = c.id and m.user_id = (select id from me)
  where c.group_id = p_group_id
    and private.is_member(p_group_id)
$$;

-- Messages d'un chat (toute la classe peut lire), du plus récent au plus ancien.
create function public.list_channel_messages(
  p_channel_id uuid, p_before timestamptz default null, p_limit integer default 50
)
returns table (
  id uuid,
  body text,
  created_at timestamptz,
  author_name text,
  author_avatar text,
  is_mine boolean,
  can_delete boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.id,
    m.body,
    m.created_at,
    p.first_name,
    p.avatar_url,
    m.author_id = (select auth.uid()),
    m.author_id = (select auth.uid()) or private.is_admin(m.group_id)
  from public.channel_messages m
  left join public.profiles p on p.id = m.author_id
  where m.channel_id = p_channel_id
    and private.is_member(m.group_id)
    and (p_before is null or m.created_at < p_before)
  order by m.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;

create function public.list_channel_chat_members(p_channel_id uuid)
returns table (first_name text, avatar_url text, is_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.first_name, p.avatar_url, x.user_id = (select auth.uid())
  from public.channel_chat_members x
  join public.profiles p on p.id = x.user_id
  where x.channel_id = p_channel_id
    and private.is_member(x.group_id)
  order by x.joined_at
  limit 500
$$;

-- Écrire : seulement après avoir rejoint le chat ; limite de débit.
create function public.send_channel_message(p_channel_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_group uuid;
  v_id uuid;
begin
  select group_id into v_group from public.channels where id = p_channel_id;
  if v_group is null or not private.is_member(v_group) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from public.channel_chat_members where channel_id = p_channel_id and user_id = v_me
  ) then
    raise exception 'chat_not_joined' using errcode = '42501';
  end if;
  if (select count(*) from public.channel_messages
      where author_id = v_me and created_at > now() - interval '1 minute')
     >= private.chat_messages_per_minute() then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  insert into public.channel_messages (channel_id, group_id, author_id, body)
  values (p_channel_id, v_group, v_me, btrim(p_body))
  returning id into v_id;
  -- Son propre message est lu.
  update public.channel_chat_members set chat_read_at = now()
  where channel_id = p_channel_id and user_id = v_me;
  return v_id;
end;
$$;

-- Supprimer un message : son auteur ou un admin de la classe.
create function public.delete_channel_message(p_message_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.channel_messages m
  where m.id = p_message_id
    and private.is_member(m.group_id)
    and (m.author_id = (select auth.uid()) or private.is_admin(m.group_id));
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function
  private.chat_messages_per_minute(),
  private.chat_topic_group(text),
  private.announce_chat_change(),
  public.join_channel_chat(uuid),
  public.leave_channel_chat(uuid),
  public.set_channel_chat_muted(uuid, boolean),
  public.mark_channel_seen(uuid, boolean),
  public.list_channel_status(uuid),
  public.list_channel_messages(uuid, timestamptz, integer),
  public.list_channel_chat_members(uuid),
  public.send_channel_message(uuid, text),
  public.delete_channel_message(uuid)
from public, anon, authenticated;
grant execute on function
  private.chat_topic_group(text),
  public.join_channel_chat(uuid),
  public.leave_channel_chat(uuid),
  public.set_channel_chat_muted(uuid, boolean),
  public.mark_channel_seen(uuid, boolean),
  public.list_channel_status(uuid),
  public.list_channel_messages(uuid, timestamptz, integer),
  public.list_channel_chat_members(uuid),
  public.send_channel_message(uuid, text),
  public.delete_channel_message(uuid)
to authenticated;

-- ------------------------------------------------------------------ nom affiché
-- Les fonctions qui renvoient le nom d'une matière renvoient désormais son nom
-- affiché (« Anglais · Groupe A »). Mêmes signatures, seule cette colonne change.

create or replace function public.list_people_in_focus()
returns table (
  user_id uuid, first_name text, avatar_path text, started_at timestamptz,
  channel_name text, group_name text, is_friend boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.user_id, p.first_name, p.avatar_url, s.started_at, c.display_name,
    case when private.is_member(s.group_id) then g.name else null end,
    private.is_friend(s.user_id)
  from public.focus_sessions s
  join public.profiles p on p.id = s.user_id
  join public.groups g on g.id = s.group_id
  left join public.channels c on c.id = s.channel_id
  where s.ended_at is null
    and s.last_heartbeat_at > now() - interval '90 seconds'
    and s.user_id <> (select auth.uid())
    and not private.is_blocked_between(s.user_id)
    and case p.focus_visibility
      when 'class' then private.is_member(s.group_id)
      when 'groups' then private.shares_group(s.user_id)
      when 'contacts' then private.shares_group(s.user_id) or private.is_friend(s.user_id)
      else false
    end
  order by s.started_at
  limit 50
$$;

create or replace function public.list_class_activity(p_limit integer default 30)
returns table (
  kind text, created_at timestamptz, actor_id uuid, actor_name text, actor_avatar text,
  title text, session_id uuid, session_title text, channel_id uuid, channel_name text,
  group_id uuid, group_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select m.group_id from public.group_members m where m.user_id = (select auth.uid())
  ),
  events as (
    select 'note'::text as kind, n.created_at, n.session_id,
      case when n.anonymous then null else n.author_id end as actor_id,
      coalesce(n.title, nt.title) as title
    from public.notes n
    left join public.note_transcriptions nt on nt.note_id = n.id
    where n.group_id in (select group_id from mine)
      and n.author_id <> (select auth.uid())
    union all
    -- Seulement la DERNIÈRE version du cours de chaque séance : chaque nouvelle
    -- fiche régénère le cours, et le fil se remplissait de « cours prêt ».
    select * from (
      select distinct on (a.session_id) 'course'::text, a.generated_at, a.session_id, null::uuid, null::text
      from public.ai_courses a
      where a.group_id in (select group_id from mine)
      order by a.session_id, a.version desc
    ) latest
    union all
    select 'question', t.created_at, t.session_id,
      case when t.anonymous then null else t.author_id end,
      coalesce(t.title, (
        select left(m.content, 120) from public.ai_messages m
        where m.thread_id = t.id and m.role = 'user' order by m.created_at limit 1
      ))
    from public.ai_threads t
    where t.group_id in (select group_id from mine) and t.shared and t.hidden_at is null
      and t.author_id <> (select auth.uid())
  )
  select e.kind, e.created_at, e.actor_id, p.first_name, p.avatar_url, e.title,
    s.id, s.title, ch.id, ch.display_name, g.id, g.name
  from events e
  join public.sessions s on s.id = e.session_id
  join public.channels ch on ch.id = s.channel_id
  join public.groups g on g.id = s.group_id
  left join public.profiles p on p.id = e.actor_id
  order by e.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100)
$$;

create or replace function public.list_my_activity(p_limit integer default 30)
returns table (
  id uuid,
  kind public.activity_kind,
  created_at timestamptz,
  is_read boolean,
  actor_name text,
  actor_avatar text,
  actor_anonymous boolean,
  excerpt text,
  note_id uuid,
  note_title text,
  session_title text,
  channel_id uuid,
  channel_name text,
  group_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    a.id,
    a.kind,
    a.created_at,
    a.read_at is not null,
    case when a.actor_anonymous then null else p.first_name end,
    case when a.actor_anonymous then null else p.avatar_url end,
    a.actor_anonymous,
    left(c.body, 120),
    n.id,
    coalesce(n.title, nt.title),
    s.title,
    ch.id,
    ch.display_name,
    n.group_id
  from public.activity a
  join public.note_comments c on c.id = a.comment_id
  join public.notes n on n.id = a.note_id
  join public.sessions s on s.id = n.session_id
  join public.channels ch on ch.id = s.channel_id
  left join public.note_transcriptions nt on nt.note_id = n.id
  left join public.profiles p on p.id = a.actor_id
  where a.recipient_id = (select auth.uid())
    and private.is_member(n.group_id)
  order by a.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100)
$$;
