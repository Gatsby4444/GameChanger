-- =============================================================================
-- Commentaires sous une fiche (comme sous un post Instagram) et Activité
-- (« X a commenté ta fiche », « X a répondu à ton commentaire »).
--
-- Deux règles différentes, deux tables (CLAUDE.md, « on sépare ») :
--   - note_comments : lisibles par la classe de la fiche ;
--   - activity      : lisible par son seul destinataire.
-- Les élèves n'ont AUCUN droit direct sur ces tables : lecture et écriture par
-- les fonctions ci-dessous (même principe que les modules de questions, #26).
-- L'anonymat d'une fiche tient parce qu'aucune fonction ne renvoie le prénom de
-- son auteur quand il commente sa propre fiche anonyme.
-- =============================================================================

create table public.note_comments (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  -- Un seul niveau de réponses : parent_id = le commentaire de tête du fil.
  parent_id uuid references public.note_comments (id) on delete cascade,
  -- Le commentaire auquel on répond (pour la mention @prénom) ; il peut être une réponse.
  reply_to_id uuid references public.note_comments (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index note_comments_note_idx on public.note_comments (note_id, created_at);
create index note_comments_parent_idx on public.note_comments (parent_id);
create index note_comments_reply_to_idx on public.note_comments (reply_to_id);
create index note_comments_author_idx on public.note_comments (author_id, created_at);
create index note_comments_group_idx on public.note_comments (group_id);

create type public.activity_kind as enum ('note_comment', 'comment_reply');

create table public.activity (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  kind public.activity_kind not null,
  actor_id uuid not null references public.profiles (id) on delete cascade,
  -- L'auteur anonyme d'une fiche qui répond : son prénom n'est jamais renvoyé.
  actor_anonymous boolean not null default false,
  note_id uuid not null references public.notes (id) on delete cascade,
  comment_id uuid not null references public.note_comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index activity_recipient_idx on public.activity (recipient_id, created_at desc);
create index activity_unread_idx on public.activity (recipient_id) where read_at is null;
create index activity_actor_idx on public.activity (actor_id);
create index activity_note_idx on public.activity (note_id);
create index activity_comment_idx on public.activity (comment_id);

alter table public.note_comments enable row level security;
alter table public.activity enable row level security;
revoke all on public.note_comments, public.activity from public, anon, authenticated;
grant all on public.note_comments, public.activity to service_role;

-- Commentaires d'une minute au plus, par élève (contre le spam).
create function private.comments_per_minute()
returns integer
language sql
immutable
set search_path = ''
as $$ select 10 $$;

-- -----------------------------------------------------------------------------
-- Lecture des commentaires d'une fiche (membres de la classe seulement).
-- author_name / author_avatar sont null quand c'est l'auteur d'une fiche anonyme.
-- -----------------------------------------------------------------------------
create function public.list_note_comments(p_note_id uuid)
returns table (
  id uuid,
  parent_id uuid,
  body text,
  created_at timestamptz,
  author_name text,
  author_avatar text,
  author_anonymous boolean,
  is_note_author boolean,
  is_mine boolean,
  can_delete boolean,
  reply_to_name text,
  reply_to_anonymous boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id,
    c.parent_id,
    c.body,
    c.created_at,
    case when n.anonymous and c.author_id = n.author_id then null else p.first_name end,
    case when n.anonymous and c.author_id = n.author_id then null else p.avatar_url end,
    n.anonymous and c.author_id = n.author_id,
    c.author_id = n.author_id,
    c.author_id = (select auth.uid()),
    c.author_id = (select auth.uid())
      or n.author_id = (select auth.uid())
      or private.is_admin(n.group_id),
    case when n.anonymous and rt.author_id = n.author_id then null else rp.first_name end,
    coalesce(n.anonymous and rt.author_id = n.author_id, false)
  from public.notes n
  join public.note_comments c on c.note_id = n.id
  left join public.profiles p on p.id = c.author_id
  left join public.note_comments rt on rt.id = c.reply_to_id
  left join public.profiles rp on rp.id = rt.author_id
  where n.id = p_note_id
    and private.is_member(n.group_id)
  order by c.created_at
  limit 500
$$;

-- -----------------------------------------------------------------------------
-- Commenter une fiche (ou répondre à un commentaire). Renvoie l'identifiant.
-- Prévient l'auteur de la fiche et la personne à qui on répond (jamais soi-même,
-- jamais deux fois la même personne pour un même commentaire).
-- -----------------------------------------------------------------------------
create function public.add_note_comment(p_note_id uuid, p_body text, p_reply_to uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_note public.notes;
  v_reply public.note_comments;
  v_id uuid;
  v_anonymous_actor boolean;
begin
  select * into v_note from public.notes where id = p_note_id;
  if not found or not private.is_member(v_note.group_id) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if (select count(*) from public.note_comments
      where author_id = v_me and created_at > now() - interval '1 minute')
     >= private.comments_per_minute() then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  if p_reply_to is not null then
    select * into v_reply from public.note_comments where id = p_reply_to and note_id = p_note_id;
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
  end if;

  insert into public.note_comments (note_id, group_id, author_id, parent_id, reply_to_id, body)
  values (
    p_note_id, v_note.group_id, v_me,
    case when p_reply_to is null then null else coalesce(v_reply.parent_id, v_reply.id) end,
    p_reply_to,
    btrim(p_body)
  )
  returning id into v_id;

  v_anonymous_actor := v_note.anonymous and v_me = v_note.author_id;
  if p_reply_to is not null and v_reply.author_id <> v_me then
    insert into public.activity (recipient_id, kind, actor_id, actor_anonymous, note_id, comment_id)
    values (v_reply.author_id, 'comment_reply', v_me, v_anonymous_actor, p_note_id, v_id);
  end if;
  if v_note.author_id <> v_me
     and (p_reply_to is null or v_reply.author_id <> v_note.author_id) then
    insert into public.activity (recipient_id, kind, actor_id, actor_anonymous, note_id, comment_id)
    values (v_note.author_id, 'note_comment', v_me, false, p_note_id, v_id);
  end if;
  return v_id;
end;
$$;

-- Supprimer un commentaire (ses réponses partent avec) : son auteur, l'auteur de
-- la fiche ou un admin de la classe.
create function public.delete_note_comment(p_comment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
begin
  delete from public.note_comments c
  using public.notes n
  where c.id = p_comment_id
    and n.id = c.note_id
    and private.is_member(n.group_id)
    and (c.author_id = v_me or n.author_id = v_me or private.is_admin(n.group_id));
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Activité de l'élève (seulement ce qui le concerne), dans les classes dont il
-- est encore membre.
-- -----------------------------------------------------------------------------
create function public.list_my_activity(p_limit integer default 30)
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
    ch.name,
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

create function public.count_unread_activity()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.activity a
  join public.notes n on n.id = a.note_id
  where a.recipient_id = (select auth.uid())
    and a.read_at is null
    and private.is_member(n.group_id)
$$;

create function public.mark_activity_read()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.activity set read_at = now()
  where recipient_id = (select auth.uid()) and read_at is null
$$;

-- -----------------------------------------------------------------------------
-- Fiches d'une classe : même fonction, avec le nombre de commentaires en plus
-- (nouvelle colonne en sortie : il faut la recréer).
-- -----------------------------------------------------------------------------
drop function public.list_group_notes(uuid, uuid);
create function public.list_group_notes(p_group_id uuid, p_session_id uuid default null)
returns table (
  id uuid,
  session_id uuid,
  source public.note_source,
  title text,
  ai_title text,
  anonymous boolean,
  is_mine boolean,
  can_delete boolean,
  author_name text,
  author_avatar text,
  page_count integer,
  storage_paths text[],
  text_content text,
  student_context text,
  created_at timestamptz,
  status public.transcription_status,
  content_kind public.note_content_kind,
  is_teacher_doc boolean,
  thanks_count integer,
  thanked_by_me boolean,
  comment_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    n.id,
    n.session_id,
    n.source,
    n.title,
    nt.title,
    n.anonymous,
    n.author_id = (select auth.uid()),
    n.author_id = (select auth.uid()) or private.is_admin(n.group_id),
    case when n.anonymous then null else p.first_name end,
    case when n.anonymous then null else p.avatar_url end,
    n.page_count,
    n.storage_paths,
    n.text_content,
    n.student_context,
    n.created_at,
    coalesce(nt.status, 'pending'),
    nt.content_kind,
    coalesce(nt.is_teacher_doc, false),
    (select count(*) from public.note_thanks t where t.note_id = n.id)::integer,
    exists (
      select 1 from public.note_thanks t
      where t.note_id = n.id and t.user_id = (select auth.uid())
    ),
    (select count(*) from public.note_comments c where c.note_id = n.id)::integer
  from public.notes n
  left join public.note_transcriptions nt on nt.note_id = n.id
  left join public.profiles p on p.id = n.author_id
  where n.group_id = p_group_id
    and private.is_member(p_group_id)
    and (p_session_id is null or n.session_id = p_session_id)
  order by n.created_at
  limit 2000
$$;

revoke all on function
  private.comments_per_minute(),
  public.list_note_comments(uuid),
  public.add_note_comment(uuid, text, uuid),
  public.delete_note_comment(uuid),
  public.list_my_activity(integer),
  public.count_unread_activity(),
  public.mark_activity_read(),
  public.list_group_notes(uuid, uuid)
from public, anon, authenticated;
grant execute on function
  public.list_note_comments(uuid),
  public.add_note_comment(uuid, text, uuid),
  public.delete_note_comment(uuid),
  public.list_my_activity(integer),
  public.count_unread_activity(),
  public.mark_activity_read(),
  public.list_group_notes(uuid, uuid)
to authenticated;
