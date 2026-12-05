-- =============================================================================
-- Amis et page d'accueil (propositions acceptées par Jay, 2026-12-05).
-- - Identifiant unique « @pseudo » : on trouve quelqu'un par son identifiant
--   exact (ou son lien), jamais en parcourant la liste des élèves.
-- - Demande d'ami acceptée par l'autre (jamais à sens unique) ; retirer, bloquer.
-- - Un ami voit mon prénom, ma photo et mon statut focus (matière, durée) si
--   « Qui me voit » vaut « Mes classes et mes amis » (contacts) ; rien d'autre.
-- - Accueil : qui est en focus (classes + amis) et le fil « Du nouveau ».
-- Tables d'amitié : aucun droit direct pour les élèves, tout passe par les
-- fonctions ci-dessous (la règle vit au serveur).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Identifiant @
-- -----------------------------------------------------------------------------
alter table public.profiles add column handle text;
alter table public.profiles add constraint profiles_handle_format
  check (handle is null or handle ~ '^[a-z0-9][a-z0-9_.]{2,19}$');
create unique index profiles_handle_idx on public.profiles (handle);
grant update (handle) on public.profiles to authenticated;

-- Identifiant libre fabriqué à partir du prénom : « charles4821 ».
create function private.make_handle(p_first_name text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_base text := left(regexp_replace(private.search_key(coalesce(p_first_name, '')), '[^a-z0-9]', '', 'g'), 14);
  v_candidate text;
begin
  if char_length(v_base) < 3 then
    v_base := v_base || 'eleve';
  end if;
  loop
    v_candidate := v_base || (1000 + floor(random() * 9000))::integer::text;
    exit when not exists (select 1 from public.profiles p where p.handle = v_candidate);
  end loop;
  return v_candidate;
end;
$$;

update public.profiles set handle = private.make_handle(first_name) where handle is null;

-- Dès que le prénom est connu, l'élève reçoit un identifiant (modifiable ensuite).
create function private.ensure_handle()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.handle is null and new.first_name is not null then
    new.handle := private.make_handle(new.first_name);
  end if;
  new.handle := lower(new.handle);
  return new;
end;
$$;

create trigger profiles_ensure_handle
  before insert or update of first_name, handle on public.profiles
  for each row execute function private.ensure_handle();

-- -----------------------------------------------------------------------------
-- Amitiés et blocages
-- -----------------------------------------------------------------------------
create table public.friendships (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
-- Une seule relation par paire, dans un sens ou dans l'autre.
create unique index friendships_pair_idx
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index friendships_addressee_idx on public.friendships (addressee_id);

create table public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.friendships enable row level security;
alter table public.user_blocks enable row level security;
revoke all on public.friendships, public.user_blocks from public, anon, authenticated;
grant all on public.friendships, public.user_blocks to service_role;

create function private.is_friend(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = (select auth.uid()) and f.addressee_id = p_user_id)
        or (f.addressee_id = (select auth.uid()) and f.requester_id = p_user_id))
  )
$$;

create function private.is_blocked_between(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = (select auth.uid()) and b.blocked_id = p_user_id)
       or (b.blocker_id = p_user_id and b.blocked_id = (select auth.uid()))
  )
$$;

-- Un ami voit mon profil (prénom, photo, identifiant) et ma photo de profil.
drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_group(id) or private.is_friend(id));

drop policy avatars_select on storage.objects;
create policy avatars_select on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (
      private.first_segment_uuid(name, '/') = (select auth.uid())
      or private.shares_group(private.first_segment_uuid(name, '/'))
      or private.is_friend(private.first_segment_uuid(name, '/'))
    )
  );

-- Relation entre moi et un autre élève (pour l'écran).
create function private.relation_with(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_user_id = (select auth.uid()) then 'me'
    when private.is_blocked_between(p_user_id) then 'blocked'
    else coalesce((
      select case
        when f.status = 'accepted' then 'friend'
        when f.requester_id = (select auth.uid()) then 'pending_out'
        else 'pending_in'
      end
      from public.friendships f
      where least(f.requester_id, f.addressee_id) = least((select auth.uid()), p_user_id)
        and greatest(f.requester_id, f.addressee_id) = greatest((select auth.uid()), p_user_id)
    ), 'none')
  end
$$;

-- Trouver un élève par son identifiant EXACT (pas de recherche approchée).
create function public.find_profile_by_handle(p_handle text)
returns table (user_id uuid, first_name text, handle text, avatar_path text, relation text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.first_name, p.handle,
    case when private.relation_with(p.id) in ('me', 'friend') or private.shares_group(p.id)
      then p.avatar_url else null end,
    private.relation_with(p.id)
  from public.profiles p
  where (select auth.uid()) is not null
    and p.handle = lower(ltrim(btrim(p_handle), '@'))
    and private.relation_with(p.id) <> 'blocked'
$$;

-- Demander en ami (ou accepter si l'autre l'avait déjà demandé). Renvoie le statut.
create function public.send_friend_request(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_relation text;
begin
  if v_me is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  v_relation := private.relation_with(p_user_id);
  if v_relation in ('me', 'blocked') then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_relation = 'friend' then
    return 'accepted';
  end if;
  if v_relation = 'pending_out' then
    return 'pending';
  end if;
  if v_relation = 'pending_in' then
    update public.friendships set status = 'accepted', accepted_at = now()
    where requester_id = p_user_id and addressee_id = v_me;
    return 'accepted';
  end if;
  if (select count(*) from public.friendships f where f.requester_id = v_me and f.status = 'pending') >= 50 then
    raise exception 'too_many_requests' using errcode = '54000';
  end if;
  insert into public.friendships (requester_id, addressee_id, status) values (v_me, p_user_id, 'pending');
  return 'pending';
end;
$$;

-- Accepter ou refuser une demande reçue.
create function public.respond_friend_request(p_requester_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_accept then
    update public.friendships set status = 'accepted', accepted_at = now()
    where requester_id = p_requester_id and addressee_id = (select auth.uid()) and status = 'pending';
  else
    delete from public.friendships
    where requester_id = p_requester_id and addressee_id = (select auth.uid()) and status = 'pending';
  end if;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- Retirer un ami, ou annuler une demande envoyée.
create function public.remove_friend(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.friendships f
  where least(f.requester_id, f.addressee_id) = least((select auth.uid()), p_user_id)
    and greatest(f.requester_id, f.addressee_id) = greatest((select auth.uid()), p_user_id)
$$;

-- Bloquer : la relation disparaît et l'autre ne peut plus me demander en ami.
create function public.block_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id = (select auth.uid()) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  perform public.remove_friend(p_user_id);
  insert into public.user_blocks (blocker_id, blocked_id)
  values ((select auth.uid()), p_user_id)
  on conflict do nothing;
end;
$$;

-- Mes amis et mes demandes (reçues, envoyées).
create function public.list_my_friends()
returns table (user_id uuid, first_name text, handle text, avatar_path text, status text, since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.first_name, p.handle, p.avatar_url,
    case
      when f.status = 'accepted' then 'friend'
      when f.addressee_id = (select auth.uid()) then 'incoming'
      else 'outgoing'
    end,
    coalesce(f.accepted_at, f.created_at)
  from public.friendships f
  join public.profiles p
    on p.id = case when f.requester_id = (select auth.uid()) then f.addressee_id else f.requester_id end
  where f.requester_id = (select auth.uid()) or f.addressee_id = (select auth.uid())
  order by 5, 6 desc
$$;

-- -----------------------------------------------------------------------------
-- Accueil : qui est en focus maintenant (classes et amis), selon « Qui me voit ».
--   class    : les membres de la classe choisie pour la session ;
--   groups   : les membres de toutes mes classes ;
--   contacts : mes classes ET mes amis ;
--   nobody   : personne.
-- -----------------------------------------------------------------------------
create function public.list_people_in_focus()
returns table (
  user_id uuid, first_name text, avatar_path text, started_at timestamptz,
  channel_name text, group_name text, is_friend boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.user_id, p.first_name, p.avatar_url, s.started_at, c.name,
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

-- -----------------------------------------------------------------------------
-- Accueil : « Du nouveau dans tes classes » (fiches, cours IA, questions partagées).
-- L'auteur d'une fiche ou d'une question anonyme n'est jamais renvoyé.
-- -----------------------------------------------------------------------------
create function public.list_class_activity(p_limit integer default 30)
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
    union all
    select 'course', a.generated_at, a.session_id, null, null
    from public.ai_courses a
    where a.group_id in (select group_id from mine)
    union all
    select 'question', t.created_at, t.session_id,
      case when t.anonymous then null else t.author_id end,
      coalesce(t.title, (
        select left(m.content, 120) from public.ai_messages m
        where m.thread_id = t.id and m.role = 'user' order by m.created_at limit 1
      ))
    from public.ai_threads t
    where t.group_id in (select group_id from mine) and t.shared and t.hidden_at is null
  )
  select e.kind, e.created_at, e.actor_id, p.first_name, p.avatar_url, e.title,
    s.id, s.title, ch.id, ch.name, g.id, g.name
  from events e
  join public.sessions s on s.id = e.session_id
  join public.channels ch on ch.id = s.channel_id
  join public.groups g on g.id = s.group_id
  left join public.profiles p on p.id = e.actor_id
  order by e.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100)
$$;

-- -----------------------------------------------------------------------------
-- Droits d'exécution
-- -----------------------------------------------------------------------------
revoke all on function
  private.make_handle(text),
  private.ensure_handle(),
  private.is_friend(uuid),
  private.is_blocked_between(uuid),
  private.relation_with(uuid),
  public.find_profile_by_handle(text),
  public.send_friend_request(uuid),
  public.respond_friend_request(uuid, boolean),
  public.remove_friend(uuid),
  public.block_user(uuid),
  public.list_my_friends(),
  public.list_people_in_focus(),
  public.list_class_activity(integer)
from public, anon, authenticated;

-- Les politiques d'accès (profils, photos) appellent ces deux-là au nom de l'élève.
grant execute on function private.is_friend(uuid), private.is_blocked_between(uuid)
  to authenticated, service_role;

grant execute on function
  public.find_profile_by_handle(text),
  public.send_friend_request(uuid),
  public.respond_friend_request(uuid, boolean),
  public.remove_friend(uuid),
  public.block_user(uuid),
  public.list_my_friends(),
  public.list_people_in_focus(),
  public.list_class_activity(integer)
to authenticated;
