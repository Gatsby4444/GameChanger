-- =============================================================================
-- Flows (suite) : registre d'XP étendu, objets, séries, quêtes, « Ça m'a aidé ».
-- Voir l'en-tête de 20261206090000_flows_gamification.sql.
-- =============================================================================

-- ------------------------------------------------------------------ objets (catalogue)
create type public.reward_kind as enum (
  'frame', 'flame', 'emoji', 'banner', 'texture', 'theme', 'emoji_pack', 'class_badge'
);

-- Le catalogue des objets : leur existence et leurs règles vivent ici ; leur
-- dessin vit dans le code (src/components/flows/item-art.tsx), par identifiant.
create table public.reward_items (
  id text primary key check (id ~ '^[a-z0-9_]{2,40}$'),
  kind public.reward_kind not null,
  name text not null,
  rarity text not null default 'commun' check (rarity in ('commun', 'rare', 'epique')),
  -- Peut sortir d'un mot plié (récompense de quête).
  in_fold boolean not null default false,
  -- Niveau personnel qui le débloque (null : pas par le niveau).
  personal_level integer check (personal_level is null or personal_level > 1),
  -- Niveau de CLASSE qui le débloque pour toute la classe (null : pas par la classe).
  class_level integer check (class_level is null or class_level > 1),
  position integer not null default 0
);

insert into public.reward_items (id, kind, name, rarity, in_fold, personal_level, class_level, position) values
  ('flame_classic', 'flame', 'Classique', 'commun', false, null, null, 0),
  ('flame_jade', 'flame', 'Jade', 'commun', false, 3, null, 1),
  ('flame_glacier', 'flame', 'Glacier', 'rare', true, null, null, 2),
  ('flame_violette', 'flame', 'Violette', 'rare', true, null, null, 3),
  ('flame_comete', 'flame', 'Comète', 'epique', false, null, 9, 4),
  ('frame_aurore', 'frame', 'Aurore', 'rare', false, 5, null, 10),
  ('frame_ocean', 'frame', 'Océan', 'commun', true, null, null, 11),
  ('frame_braise', 'frame', 'Braise', 'commun', true, null, null, 12),
  ('frame_menthe', 'frame', 'Menthe', 'commun', true, null, null, 13),
  ('frame_or', 'frame', 'Or', 'epique', false, 10, null, 14),
  ('emoji_eureka', 'emoji', 'Eurêka', 'commun', true, null, null, 20),
  ('emoji_cerveau', 'emoji', 'Cerveau en feu', 'commun', true, null, null, 21),
  ('emoji_cafe', 'emoji', 'Café serré', 'commun', true, null, null, 22),
  ('emoji_fusee', 'emoji', 'Fusée', 'rare', true, null, null, 23),
  ('emoji_cent', 'emoji', 'Cent pour cent', 'rare', true, null, null, 24),
  ('emoji_zen', 'emoji', 'Zen', 'commun', true, null, null, 25),
  ('banner_ardoise', 'banner', 'Ardoise', 'commun', false, null, 2, 30),
  ('texture_points', 'texture', 'Points', 'commun', false, null, 3, 31),
  ('banner_aurore', 'banner', 'Aurore', 'rare', false, null, 5, 32),
  ('texture_quadrille', 'texture', 'Quadrillé', 'rare', false, null, 6, 33),
  ('emoji_pack_labo', 'emoji_pack', 'Pack « Labo »', 'rare', false, null, 8, 34),
  ('theme_nuit', 'theme', 'Nuit étoilée', 'epique', false, null, 10, 35),
  ('class_badge_legende', 'class_badge', 'Légende', 'epique', false, null, 12, 36);

alter table public.reward_items enable row level security;
revoke all on public.reward_items from public, anon, authenticated;
grant all on public.reward_items to service_role;

-- Objets obtenus par un élève (niveau, mot plié).
create table public.user_items (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_id text not null references public.reward_items (id) on delete cascade,
  source text not null check (source in ('level', 'fold')),
  obtained_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
alter table public.user_items enable row level security;
revoke all on public.user_items from public, anon, authenticated;
grant all on public.user_items to service_role;

-- Objets portés (cadre, flamme). Écrits seulement par equip_item.
alter table public.profiles
  add column frame_item text references public.reward_items (id) on delete set null,
  add column flame_item text references public.reward_items (id) on delete set null;

-- ------------------------------------------------------------------ série : état non déductible
create table public.flow_state (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  freezes integer not null default 1 check (freezes between 0 and 2)
);
create table public.streak_freeze_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);
alter table public.flow_state enable row level security;
alter table public.streak_freeze_days enable row level security;
revoke all on public.flow_state, public.streak_freeze_days from public, anon, authenticated;
grant all on public.flow_state, public.streak_freeze_days to service_role;

-- ------------------------------------------------------------------ quêtes réclamées
create table public.quest_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  quest_key text not null,
  created_at timestamptz not null default now(),
  unique (user_id, day, quest_key)
);
create table public.class_quest_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  week_start date not null,
  created_at timestamptz not null default now(),
  unique (user_id, group_id, week_start)
);
create index class_quest_claims_group_idx on public.class_quest_claims (group_id);
alter table public.quest_claims enable row level security;
alter table public.class_quest_claims enable row level security;
revoke all on public.quest_claims, public.class_quest_claims from public, anon, authenticated;
grant all on public.quest_claims, public.class_quest_claims to service_role;

-- ------------------------------------------------------------------ « Ça m'a aidé »
-- Visible seulement par celui qui appuie ; l'auteur du commentaire gagne de l'XP.
create table public.comment_helpful (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.note_comments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (comment_id, user_id)
);
create index comment_helpful_user_idx on public.comment_helpful (user_id, created_at);
alter table public.comment_helpful enable row level security;
revoke all on public.comment_helpful from public, anon, authenticated;
grant all on public.comment_helpful to service_role;

-- ------------------------------------------------------------------ registre d'XP étendu
-- Les quêtes du jour sont personnelles : elles n'appartiennent à aucune classe.
alter table public.points_ledger alter column group_id drop not null;
alter table public.points_ledger
  add column helpful_id uuid references public.comment_helpful (id) on delete cascade,
  add column quest_claim_id uuid references public.quest_claims (id) on delete cascade,
  add column class_quest_claim_id uuid references public.class_quest_claims (id) on delete cascade;
alter table public.points_ledger drop constraint points_ledger_reference;
alter table public.points_ledger add constraint points_ledger_reference check (
  (reason = 'note_ready' and note_id is not null and group_id is not null)
  or (reason = 'thanks_received' and thanks_id is not null and group_id is not null)
  or (reason = 'focus' and focus_session_id is not null and group_id is not null)
  or (reason = 'helpful_received' and helpful_id is not null and group_id is not null)
  or (reason = 'quest' and quest_claim_id is not null and group_id is null)
  or (reason = 'class_quest' and class_quest_claim_id is not null and group_id is not null)
);
create index points_ledger_helpful_idx on public.points_ledger (helpful_id);
create index points_ledger_quest_idx on public.points_ledger (quest_claim_id);
create index points_ledger_class_quest_idx on public.points_ledger (class_quest_claim_id);

-- XP pour « ça m'a aidé » et plafonds (tenus ici, une seule source).
create function private.helpful_xp() returns integer
language sql immutable set search_path = '' as $$ select 5 $$;
create function private.helpful_daily_cap() returns integer
language sql immutable set search_path = '' as $$ select 5 $$;   -- reçus par jour
create function private.helpful_pair_daily_cap() returns integer
language sql immutable set search_path = '' as $$ select 2 $$;   -- même paire, par jour

-- ------------------------------------------------------------------ jours actifs et série
create function private.today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone private.app_tz())::date $$;

create function private.day_of(p_at timestamptz) returns date
language sql immutable set search_path = '' as $$ select (p_at at time zone private.app_tz())::date $$;

-- Jours de travail d'un élève depuis p_since : 10 min de focus validé, ou une fiche lisible.
create function private.active_days(p_user uuid, p_since date)
returns table (day date)
language sql stable security definer set search_path = '' as $$
  select s.d from (
    select private.day_of(f.started_at) as d
    from public.focus_sessions f
    where f.user_id = p_user and f.started_at >= (p_since::timestamp at time zone private.app_tz())
    group by 1
    having sum(f.validated_seconds) >= private.streak_min_focus_seconds()
    union
    select private.day_of(l.created_at)
    from public.points_ledger l
    where l.user_id = p_user and l.reason = 'note_ready'
      and l.created_at >= (p_since::timestamp at time zone private.app_tz())
  ) s
$$;

-- Série en cours au jour p_today : jours actifs consécutifs (les jours sauvés par un
-- gel font le lien sans compter). Aujourd'hui pas encore actif : la série vaut celle d'hier.
create function private.current_streak(p_user uuid, p_today date)
returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  v_active date[];
  v_frozen date[];
  v_day date := p_today;
  v_count integer := 0;
begin
  select coalesce(array_agg(a.day), '{}') into v_active from private.active_days(p_user, p_today - 800) a;
  select coalesce(array_agg(z.day), '{}') into v_frozen
  from public.streak_freeze_days z where z.user_id = p_user and z.day > p_today - 800;
  if not (v_day = any (v_active)) then
    v_day := v_day - 1;
  end if;
  while v_day = any (v_active) or v_day = any (v_frozen) loop
    if v_day = any (v_active) then
      v_count := v_count + 1;
    end if;
    v_day := v_day - 1;
  end loop;
  return v_count;
end;
$$;

-- Meilleure série de l'élève (jusqu'à p_today).
create function private.best_streak(p_user uuid, p_today date)
returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  v_active date[];
  v_frozen date[];
  v_day date;
  v_run integer := 0;
  v_best integer := 0;
begin
  select coalesce(array_agg(a.day order by a.day), '{}') into v_active from private.active_days(p_user, p_today - 800) a;
  if cardinality(v_active) = 0 then
    return 0;
  end if;
  select coalesce(array_agg(z.day), '{}') into v_frozen
  from public.streak_freeze_days z where z.user_id = p_user and z.day > p_today - 800;
  for v_day in select generate_series(v_active[1], p_today, interval '1 day')::date loop
    if v_day = any (v_active) then
      v_run := v_run + 1;
      v_best := greatest(v_best, v_run);
    elsif not (v_day = any (v_frozen)) and v_day < p_today then
      v_run := 0;
    end if;
  end loop;
  return v_best;
end;
$$;

-- Gels de série : appliqués automatiquement aux jours manqués juste avant hier
-- inclus, si l'élève en a assez pour tous les couvrir et qu'une série existait.
create function private.apply_streak_freezes(p_user uuid, p_today date)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_last date;
  v_missing integer;
  v_freezes integer;
begin
  insert into public.flow_state (user_id) values (p_user) on conflict do nothing;
  select max(d) into v_last from (
    select a.day as d from private.active_days(p_user, p_today - 30) a where a.day < p_today
    union
    select z.day from public.streak_freeze_days z where z.user_id = p_user and z.day < p_today
  ) x;
  if v_last is null or v_last >= p_today - 1 then
    return;
  end if;
  v_missing := (p_today - 1) - v_last;
  select freezes into v_freezes from public.flow_state where user_id = p_user for update;
  if v_missing > v_freezes then
    return;
  end if;
  insert into public.streak_freeze_days (user_id, day)
  select p_user, generate_series(v_last + 1, p_today - 1, interval '1 day')::date
  on conflict do nothing;
  update public.flow_state set freezes = freezes - v_missing where user_id = p_user;
end;
$$;

-- ------------------------------------------------------------------ XP et niveau
create function private.user_xp(p_user uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(points), 0)::integer from public.points_ledger where user_id = p_user
$$;

-- Objets débloqués par le niveau personnel : donnés dès que le niveau est atteint.
create function private.grant_level_items(p_user uuid)
returns void
language sql security definer set search_path = '' as $$
  insert into public.user_items (user_id, item_id, source)
  select p_user, r.id, 'level'
  from public.reward_items r
  where r.personal_level is not null
    and r.personal_level <= private.level_of(private.user_xp(p_user))
  on conflict do nothing
$$;

-- ------------------------------------------------------------------ quêtes du jour
-- Trois quêtes par jour, qui tournent (une source unique : cette fonction).
create function private.daily_quest_keys(p_day date) returns text[]
language sql immutable set search_path = '' as $$
  select case (((p_day - date '2026-01-05') % 3) + 3) % 3
    when 0 then array['note', 'focus25', 'thanks2']
    when 1 then array['comment', 'focus45', 'thanks2']
    else array['note', 'focus25', 'comment']
  end
$$;

-- Avancement d'une quête pour un élève, un jour donné.
create function private.quest_progress(p_user uuid, p_key text, p_day date)
returns table (progress integer, target integer)
language sql stable security definer set search_path = '' as $$
  select
    case p_key
      when 'note' then (select count(*) from public.points_ledger l
        where l.user_id = p_user and l.reason = 'note_ready' and private.day_of(l.created_at) = p_day)
      when 'focus25' then (select coalesce(sum(f.validated_seconds), 0) from public.focus_sessions f
        where f.user_id = p_user and private.day_of(f.started_at) = p_day)
      when 'focus45' then (select coalesce(sum(f.validated_seconds), 0) from public.focus_sessions f
        where f.user_id = p_user and private.day_of(f.started_at) = p_day)
      when 'thanks2' then (select count(*) from public.note_thanks t
        where t.user_id = p_user and private.day_of(t.created_at) = p_day)
      when 'comment' then (select count(*) from public.note_comments c
        where c.author_id = p_user and private.day_of(c.created_at) = p_day)
      else 0
    end::integer,
    case p_key
      when 'note' then 1 when 'focus25' then 1500 when 'focus45' then 2700
      when 'thanks2' then 2 when 'comment' then 1 else 1
    end
$$;

-- ------------------------------------------------------------------ mot plié (récompense)
-- Contenu tiré au sort PAR LE SERVEUR : un objet du mot plié pas encore possédé,
-- un gel de série, ou un bonus d'XP. Renvoie ce qui a été obtenu.
create function private.open_fold(p_user uuid)
returns table (kind text, item_id text, bonus_xp integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_roll double precision := random();
  v_item text;
  v_freezes integer;
begin
  insert into public.flow_state (user_id) values (p_user) on conflict do nothing;
  select freezes into v_freezes from public.flow_state where user_id = p_user;
  if v_roll < 0.6 then
    select r.id into v_item from public.reward_items r
    where r.in_fold and not exists (
      select 1 from public.user_items u where u.user_id = p_user and u.item_id = r.id)
    order by random() limit 1;
    if v_item is not null then
      insert into public.user_items (user_id, item_id, source) values (p_user, v_item, 'fold');
      return query select 'item'::text, v_item, 0;
      return;
    end if;
  end if;
  if v_roll < 0.8 and v_freezes < 2 then
    update public.flow_state set freezes = freezes + 1 where user_id = p_user;
    return query select 'freeze'::text, null::text, 0;
    return;
  end if;
  return query select 'xp'::text, null::text, 20;
end;
$$;

-- ------------------------------------------------------------------ lecture : mes Flows
create function public.my_progress()
returns table (
  xp integer, level integer, level_start integer, level_next integer,
  streak integer, best_streak integer, today_active boolean, freezes integer,
  frame_item text, flame_item text
)
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  v_today date := private.today();
  v_xp integer;
  v_level integer;
begin
  if v_me is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  -- Entretien à la lecture (idempotent) : gels du jour manqué, objets de niveau.
  perform private.apply_streak_freezes(v_me, v_today);
  perform private.grant_level_items(v_me);
  v_xp := private.user_xp(v_me);
  v_level := private.level_of(v_xp);
  return query
    select v_xp, v_level,
      case when v_level = 1 then 0 else private.level_threshold(v_level - 1) end,
      private.level_threshold(v_level),
      private.current_streak(v_me, v_today),
      private.best_streak(v_me, v_today),
      exists (select 1 from private.active_days(v_me, v_today) a where a.day = v_today),
      (select f.freezes from public.flow_state f where f.user_id = v_me),
      p.frame_item, p.flame_item
    from public.profiles p where p.id = v_me;
end;
$$;

-- Les 7 jours de la semaine en cours (lundi → dimanche).
create function public.my_week()
returns table (day date, state text)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id, private.today() as today),
  week as (
    select generate_series(
      (select today from me) - ((extract(isodow from (select today from me))::integer) - 1),
      (select today from me) - ((extract(isodow from (select today from me))::integer) - 1) + 6,
      interval '1 day')::date as d
  )
  select w.d,
    case
      when w.d > (select today from me) then 'future'
      when exists (select 1 from private.active_days((select id from me), w.d) a where a.day = w.d) then 'active'
      when exists (select 1 from public.streak_freeze_days z where z.user_id = (select id from me) and z.day = w.d) then 'frozen'
      when w.d = (select today from me) then 'today'
      else 'missed'
    end
  from week w order by w.d
$$;

create function public.my_daily_quests()
returns table (quest_key text, progress integer, target integer, claimed boolean)
language sql stable security definer set search_path = '' as $$
  select k.key, least(p.progress, p.target), p.target,
    exists (select 1 from public.quest_claims c
            where c.user_id = (select auth.uid()) and c.day = private.today() and c.quest_key = k.key)
  from unnest(private.daily_quest_keys(private.today())) with ordinality as k(key, ord)
  cross join lateral private.quest_progress((select auth.uid()), k.key, private.today()) p
  order by k.ord
$$;

-- Réclamer une quête du jour terminée : XP + mot plié. Renvoie ce qui a été obtenu
-- et le niveau avant / après (pour l'animation).
create function public.claim_daily_quest(p_key text)
returns table (kind text, item_id text, xp_gained integer, level_before integer, level_after integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  v_today date := private.today();
  v_progress integer;
  v_target integer;
  v_claim uuid;
  v_before integer;
  v_fold record;
  v_xp integer;
begin
  if not (p_key = any (private.daily_quest_keys(v_today))) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select q.progress, q.target into v_progress, v_target from private.quest_progress(v_me, p_key, v_today) q;
  if v_progress < v_target then
    raise exception 'quest_not_done' using errcode = '22023';
  end if;
  v_before := private.level_of(private.user_xp(v_me));
  insert into public.quest_claims (user_id, day, quest_key) values (v_me, v_today, p_key)
  on conflict do nothing returning id into v_claim;
  if v_claim is null then
    raise exception 'quest_already_claimed' using errcode = '22023';
  end if;
  select * into v_fold from private.open_fold(v_me);
  v_xp := 10 + v_fold.bonus_xp;
  insert into public.points_ledger (user_id, group_id, reason, points, quest_claim_id)
  values (v_me, null, 'quest', v_xp, v_claim);
  perform private.grant_level_items(v_me);
  return query select v_fold.kind, v_fold.item_id, v_xp, v_before, private.level_of(private.user_xp(v_me));
end;
$$;

-- ------------------------------------------------------------------ séries à deux et de la classe
create function public.my_duo_streaks()
returns table (user_id uuid, first_name text, avatar_url text, streak integer)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  v_today date := private.today();
  v_mine date[];
  v_friend record;
  v_theirs date[];
  v_day date;
  v_count integer;
begin
  select coalesce(array_agg(a.day), '{}') into v_mine from private.active_days(v_me, v_today - 400) a;
  for v_friend in
    select p.id, p.first_name, p.avatar_url from public.friendships f
    join public.profiles p on p.id = case when f.requester_id = v_me then f.addressee_id else f.requester_id end
    where f.status = 'accepted' and (f.requester_id = v_me or f.addressee_id = v_me)
    limit 50
  loop
    select coalesce(array_agg(a.day), '{}') into v_theirs from private.active_days(v_friend.id, v_today - 400) a;
    v_day := v_today;
    if not (v_day = any (v_mine) and v_day = any (v_theirs)) then
      v_day := v_day - 1;
    end if;
    v_count := 0;
    while v_day = any (v_mine) and v_day = any (v_theirs) loop
      v_count := v_count + 1;
      v_day := v_day - 1;
    end loop;
    if v_count > 0 then
      user_id := v_friend.id; first_name := v_friend.first_name; avatar_url := v_friend.avatar_url; streak := v_count;
      return next;
    end if;
  end loop;
end;
$$;

-- Flammes de la classe : la série de chaque membre (visible par la classe, décision de Jay).
create function public.class_streaks(p_group_id uuid)
returns table (user_id uuid, first_name text, avatar_url text, frame_item text, flame_item text, streak integer)
language sql stable security definer set search_path = '' as $$
  select * from (
    select p.id, p.first_name, p.avatar_url, p.frame_item, p.flame_item,
      private.current_streak(p.id, private.today()) as streak
    from public.group_members m join public.profiles p on p.id = m.user_id
    where m.group_id = p_group_id and private.is_member(p_group_id)
  ) s where s.streak > 0
  order by s.streak desc, s.first_name
  limit 20
$$;

-- ------------------------------------------------------------------ classe : niveau, quête, récompenses
create function private.class_members(p_group_id uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.group_members where group_id = p_group_id
$$;
create function private.class_xp(p_group_id uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(points), 0)::integer from public.points_ledger where group_id = p_group_id
$$;
create function private.class_level(p_group_id uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select private.class_level_of(private.class_xp(p_group_id), private.class_members(p_group_id))
$$;
create function private.week_start(p_day date) returns date
language sql immutable set search_path = '' as $$
  select p_day - (extract(isodow from p_day)::integer - 1)
$$;
-- Quête de la semaine : 1 h de focus par élève (5 h au moins), toute la classe ensemble.
create function private.class_quest_target(p_members integer) returns integer
language sql immutable set search_path = '' as $$ select greatest(p_members, 5) * 3600 $$;

create function public.class_progress(p_group_id uuid)
returns table (
  xp integer, members integer, level integer, level_start integer, level_next integer,
  quest_progress integer, quest_target integer, quest_claimed boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_members integer;
  v_xp integer;
  v_level integer;
  v_week date := private.week_start(private.today());
begin
  if not private.is_member(p_group_id) then
    return;
  end if;
  v_members := private.class_members(p_group_id);
  v_xp := private.class_xp(p_group_id);
  v_level := private.class_level_of(v_xp, v_members);
  return query select
    v_xp, v_members, v_level,
    case when v_level = 1 then 0 else private.class_threshold(v_level - 1, v_members) end,
    private.class_threshold(v_level, v_members),
    least(
      (select coalesce(sum(f.validated_seconds), 0) from public.focus_sessions f
       where f.group_id = p_group_id and private.day_of(f.started_at) >= v_week)::integer,
      private.class_quest_target(v_members)),
    private.class_quest_target(v_members),
    exists (select 1 from public.class_quest_claims c
            where c.user_id = (select auth.uid()) and c.group_id = p_group_id and c.week_start = v_week);
end;
$$;

create function public.claim_class_quest(p_group_id uuid)
returns table (kind text, item_id text, xp_gained integer, level_before integer, level_after integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  v_progress record;
  v_claim uuid;
  v_before integer;
  v_fold record;
  v_xp integer;
begin
  if not private.is_member(p_group_id) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select * into v_progress from public.class_progress(p_group_id);
  if v_progress.quest_progress < v_progress.quest_target then
    raise exception 'quest_not_done' using errcode = '22023';
  end if;
  v_before := private.level_of(private.user_xp(v_me));
  insert into public.class_quest_claims (user_id, group_id, week_start)
  values (v_me, p_group_id, private.week_start(private.today()))
  on conflict do nothing returning id into v_claim;
  if v_claim is null then
    raise exception 'quest_already_claimed' using errcode = '22023';
  end if;
  select * into v_fold from private.open_fold(v_me);
  v_xp := 25 + v_fold.bonus_xp;
  insert into public.points_ledger (user_id, group_id, reason, points, class_quest_claim_id)
  values (v_me, p_group_id, 'class_quest', v_xp, v_claim);
  perform private.grant_level_items(v_me);
  return query select v_fold.kind, v_fold.item_id, v_xp, v_before, private.level_of(private.user_xp(v_me));
end;
$$;

-- Récompenses de la classe (débloquées par son niveau) et décor porté par sa page :
-- la meilleure bannière, texture et thème débloqués.
create function public.class_rewards(p_group_id uuid)
returns table (item_id text, kind public.reward_kind, name text, rarity text, class_level integer, unlocked boolean)
language sql stable security definer set search_path = '' as $$
  select r.id, r.kind, r.name, r.rarity, r.class_level, r.class_level <= private.class_level(p_group_id)
  from public.reward_items r
  where r.class_level is not null and private.is_member(p_group_id)
  order by r.class_level, r.position
$$;

create function public.class_decor(p_group_id uuid)
returns table (banner text, texture text, theme text, level integer)
language sql stable security definer set search_path = '' as $$
  with lvl as (select private.class_level(p_group_id) as v)
  select
    (select r.id from public.reward_items r where r.kind = 'banner' and r.class_level <= (select v from lvl) order by r.class_level desc limit 1),
    (select r.id from public.reward_items r where r.kind = 'texture' and r.class_level <= (select v from lvl) order by r.class_level desc limit 1),
    (select r.id from public.reward_items r where r.kind = 'theme' and r.class_level <= (select v from lvl) order by r.class_level desc limit 1),
    (select v from lvl)
  where private.is_member(p_group_id)
$$;

-- ------------------------------------------------------------------ collection et objets portés
-- Objets que l'élève possède ou peut porter (débloqués par une de ses classes).
create function public.my_items()
returns table (item_id text, kind public.reward_kind, name text, rarity text, owned boolean, source text, personal_level integer, class_level integer)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id),
  class_best as (
    select coalesce(max(private.class_level(m.group_id)), 1) as v
    from public.group_members m where m.user_id = (select id from me)
  )
  select r.id, r.kind, r.name, r.rarity,
    r.id = 'flame_classic'
      or exists (select 1 from public.user_items u where u.user_id = (select id from me) and u.item_id = r.id)
      or (r.class_level is not null and r.class_level <= (select v from class_best)),
    coalesce((select u.source from public.user_items u where u.user_id = (select id from me) and u.item_id = r.id),
      case when r.class_level is not null then 'class' when r.id = 'flame_classic' then 'default' else null end),
    r.personal_level, r.class_level
  from public.reward_items r
  where r.kind in ('frame', 'flame', 'emoji')
  order by r.position
$$;

-- Porter un cadre ou une flamme (null : retirer). Seulement un objet qu'on peut porter.
create function public.equip_item(p_kind public.reward_kind, p_item_id text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_kind not in ('frame', 'flame') then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  if p_item_id is not null and not exists (
    select 1 from public.my_items() i where i.item_id = p_item_id and i.kind = p_kind and i.owned
  ) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_kind = 'frame' then
    update public.profiles set frame_item = p_item_id where id = (select auth.uid());
  else
    update public.profiles set flame_item = p_item_id where id = (select auth.uid());
  end if;
end;
$$;

-- Badges : calculés à partir de ce que l'élève a fait (rien n'est stocké).
create function public.my_badges()
returns table (badge_key text, progress integer, target integer)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id, private.today() as today)
  select * from (values
    ('first_note', (select count(*)::integer from public.points_ledger l where l.user_id = (select id from me) and l.reason = 'note_ready'), 1),
    ('streak_7', private.best_streak((select id from me), (select today from me)), 7),
    ('focus_3h', (select coalesce(sum(f.validated_seconds), 0)::integer / 60 from public.focus_sessions f where f.user_id = (select id from me)), 180),
    ('helpful_10', (select count(*)::integer from public.points_ledger l where l.user_id = (select id from me) and l.reason = 'helpful_received'), 10),
    ('thanks_50', (select count(*)::integer from public.points_ledger l where l.user_id = (select id from me) and l.reason = 'thanks_received'), 50),
    ('streak_30', private.best_streak((select id from me), (select today from me)), 30),
    ('night_owl', (select count(*)::integer from public.focus_sessions f where f.user_id = (select id from me)
       and extract(hour from f.started_at at time zone private.app_tz()) >= 23 and f.validated_seconds >= 1200), 1)
  ) as b(badge_key, progress, target)
$$;

-- ------------------------------------------------------------------ « Ça m'a aidé »
-- Un élève de la classe, sur le commentaire de quelqu'un d'autre, une fois. L'auteur
-- gagne de l'XP (dans les plafonds) et l'apprend dans son Activité ; personne d'autre
-- ne voit le geste.
create function public.mark_comment_helpful(p_comment_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  v_comment public.note_comments;
  v_note public.notes;
  v_id uuid;
  v_today date := private.today();
begin
  select * into v_comment from public.note_comments where id = p_comment_id;
  if not found or not private.is_member(v_comment.group_id) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_comment.author_id = v_me then
    raise exception 'cannot_help_self' using errcode = '22023';
  end if;
  insert into public.comment_helpful (comment_id, user_id) values (p_comment_id, v_me)
  on conflict do nothing returning id into v_id;
  if v_id is null then
    return; -- déjà marqué : rien de plus
  end if;
  select * into v_note from public.notes where id = v_comment.note_id;
  -- XP seulement dans les plafonds (reçus par jour, même paire par jour).
  if (select count(*) from public.points_ledger l
      where l.user_id = v_comment.author_id and l.reason = 'helpful_received'
        and private.day_of(l.created_at) = v_today) < private.helpful_daily_cap()
     and (select count(*) from public.comment_helpful h
          join public.note_comments c on c.id = h.comment_id
          where h.user_id = v_me and c.author_id = v_comment.author_id
            and private.day_of(h.created_at) = v_today) <= private.helpful_pair_daily_cap() then
    insert into public.points_ledger (user_id, group_id, reason, points, helpful_id)
    values (v_comment.author_id, v_comment.group_id, 'helpful_received', private.helpful_xp(), v_id);
  end if;
  insert into public.activity (recipient_id, kind, actor_id, actor_anonymous, note_id, comment_id)
  values (v_comment.author_id, 'comment_helpful', v_me, false, v_comment.note_id, p_comment_id);
end;
$$;

-- Commentaires d'une fiche : + « je l'ai trouvé utile » (visible seulement par moi).
drop function public.list_note_comments(uuid);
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
  reply_to_anonymous boolean,
  helped_me boolean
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
    coalesce(n.anonymous and rt.author_id = n.author_id, false),
    exists (select 1 from public.comment_helpful h where h.comment_id = c.id and h.user_id = (select auth.uid()))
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

-- ------------------------------------------------------------------ droits
revoke all on function
  public.my_progress(), public.my_week(), public.my_daily_quests(), public.claim_daily_quest(text),
  public.my_duo_streaks(), public.class_streaks(uuid), public.class_progress(uuid),
  public.claim_class_quest(uuid), public.class_rewards(uuid), public.class_decor(uuid),
  public.my_items(), public.equip_item(public.reward_kind, text), public.my_badges(),
  public.mark_comment_helpful(uuid), public.list_note_comments(uuid),
  private.active_days(uuid, date), private.current_streak(uuid, date), private.best_streak(uuid, date),
  private.apply_streak_freezes(uuid, date), private.user_xp(uuid), private.grant_level_items(uuid),
  private.quest_progress(uuid, text, date), private.open_fold(uuid), private.class_members(uuid),
  private.class_xp(uuid), private.class_level(uuid)
from public, anon, authenticated;
grant execute on function
  public.my_progress(), public.my_week(), public.my_daily_quests(), public.claim_daily_quest(text),
  public.my_duo_streaks(), public.class_streaks(uuid), public.class_progress(uuid),
  public.claim_class_quest(uuid), public.class_rewards(uuid), public.class_decor(uuid),
  public.my_items(), public.equip_item(public.reward_kind, text), public.my_badges(),
  public.mark_comment_helpful(uuid), public.list_note_comments(uuid)
to authenticated;
