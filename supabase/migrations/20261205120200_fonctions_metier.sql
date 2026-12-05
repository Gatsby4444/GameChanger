-- =============================================================================
-- VBA — règles métier tenues par la base
--
-- Chaque règle vit ici une seule fois ; l'interface ne fait que l'annoncer.
--   * cohérence : group_id recopié du parent par déclencheur ;
--   * classes : création, adhésion (lien, code, recherche), nouveau code ;
--   * fiches : chemins de stockage vérifiés, transcription créée d'office ;
--   * points : +15 fiche lisible, +2 merci reçu, +1 / 5 min de focus validées,
--     plafond 60 pts de focus par jour (heure de Paris) ;
--   * focus : durée validée par heartbeats (trous > 60 s exclus) ;
--   * IA : seuil du cours, verrou de génération (10 min), quota de questions.
--
-- Les fonctions « security definer » vérifient elles-mêmes auth.uid() et
-- l'appartenance au groupe : elles ne font confiance à aucun paramètre.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Profil créé à l'inscription (prénom repris de Google s'il est fourni).
-- -----------------------------------------------------------------------------
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := nullif(btrim(coalesce(
    new.raw_user_meta_data ->> 'first_name',
    new.raw_user_meta_data ->> 'given_name',
    split_part(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), ' ', 1)
  )), '');
  insert into public.profiles (id, first_name)
  values (new.id, left(v_name, 40))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Cohérence de group_id : toujours recopié du parent, jamais du navigateur.
-- -----------------------------------------------------------------------------
create function private.set_group_from_channel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select c.group_id into new.group_id from public.channels c where c.id = new.channel_id;
  if new.group_id is null then
    raise exception 'channel_not_found' using errcode = 'P0002';
  end if;
  return new;
end;
$$;

create trigger sessions_set_group
  before insert on public.sessions
  for each row execute function private.set_group_from_channel();

create function private.set_group_from_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select s.group_id into new.group_id from public.sessions s where s.id = new.session_id;
  if new.group_id is null then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;
  return new;
end;
$$;

create trigger notes_set_group
  before insert on public.notes
  for each row execute function private.set_group_from_session();
create trigger ai_courses_set_group
  before insert on public.ai_courses
  for each row execute function private.set_group_from_session();
create trigger ai_messages_set_group
  before insert on public.ai_messages
  for each row execute function private.set_group_from_session();

create function private.set_group_from_note()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select n.group_id into new.group_id from public.notes n where n.id = new.note_id;
  if new.group_id is null then
    raise exception 'note_not_found' using errcode = 'P0002';
  end if;
  return new;
end;
$$;

create trigger note_thanks_set_group
  before insert on public.note_thanks
  for each row execute function private.set_group_from_note();
create trigger note_transcriptions_set_group
  before insert on public.note_transcriptions
  for each row execute function private.set_group_from_note();

-- -----------------------------------------------------------------------------
-- Fiches : chemins de stockage obligatoirement rangés sous
-- <group_id>/<session_id>/<note_id>/, puis transcription créée d'office.
-- Une fiche texte n'a rien à lire : elle est « prête » tout de suite.
-- -----------------------------------------------------------------------------
create function private.check_note_paths()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefix text := new.group_id::text || '/' || new.session_id::text || '/' || new.id::text || '/';
  v_path text;
begin
  foreach v_path in array new.storage_paths loop
    if left(v_path, char_length(v_prefix)) <> v_prefix or v_path like '%..%' then
      raise exception 'invalid_storage_path' using errcode = '22023';
    end if;
  end loop;
  if new.source <> 'text' then
    new.page_count := cardinality(new.storage_paths);
  else
    new.page_count := 0;
  end if;
  return new;
end;
$$;

-- Nommé pour passer après notes_set_group (les déclencheurs s'exécutent par ordre alphabétique).
create trigger notes_ton_check_paths
  before insert on public.notes
  for each row execute function private.check_note_paths();

create function private.create_note_transcription()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.source = 'text' then
    insert into public.note_transcriptions (note_id, status, content_md, model)
    values (new.id, 'ready', new.text_content, 'texte-saisi');
  else
    insert into public.note_transcriptions (note_id, status) values (new.id, 'pending');
  end if;
  return new;
end;
$$;

create trigger notes_create_transcription
  after insert on public.notes
  for each row execute function private.create_note_transcription();

-- -----------------------------------------------------------------------------
-- Points : fiche lisible (+15), merci reçu (+2). Écrits ici seulement.
-- -----------------------------------------------------------------------------
create function private.award_note_ready()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'ready' and (tg_op = 'INSERT' or old.status is distinct from 'ready') then
    insert into public.points_ledger (user_id, group_id, reason, points, note_id)
    select n.author_id, n.group_id, 'note_ready', 15, n.id
    from public.notes n where n.id = new.note_id
    on conflict do nothing;
  end if;
  return new;
end;
$$;

create trigger note_transcriptions_award
  after insert or update of status on public.note_transcriptions
  for each row execute function private.award_note_ready();

create function private.check_and_award_thanks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid;
begin
  select n.author_id into v_author from public.notes n where n.id = new.note_id;
  if v_author = new.user_id then
    raise exception 'cannot_thank_own_note' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger note_thanks_check_self
  before insert on public.note_thanks
  for each row execute function private.check_and_award_thanks();

create function private.award_thanks_received()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.points_ledger (user_id, group_id, reason, points, thanks_id)
  select n.author_id, new.group_id, 'thanks_received', 2, new.id
  from public.notes n where n.id = new.note_id
  on conflict do nothing;
  return new;
end;
$$;

create trigger note_thanks_award
  after insert on public.note_thanks
  for each row execute function private.award_thanks_received();

-- -----------------------------------------------------------------------------
-- Codes d'invitation
-- -----------------------------------------------------------------------------
create function private.random_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  -- 32 caractères : ni 0, ni O, ni 1, ni I. 32 divise 256 : tirage sans biais.
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(6);
  v_code text := '';
begin
  for i in 0..5 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  end loop;
  return v_code;
end;
$$;

create function private.random_invite_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(rtrim(encode(extensions.gen_random_bytes(18), 'base64'), '='), '+/', '-_')
$$;

-- Normalise une saisie de code (« abc-def », « ABC DEF ») ; même règle que
-- normalizeInviteCode() côté TypeScript, qui ne sert qu'à l'affichage.
create function private.normalize_invite_code(p_input text)
returns text
language sql
immutable
set search_path = ''
as $$ select upper(regexp_replace(coalesce(p_input, ''), '[^A-Za-z0-9]', '', 'g')) $$;

-- -----------------------------------------------------------------------------
-- Créer une classe : établissement (existant ou nouveau), groupe, admin,
-- salons par défaut. Renvoie l'id du groupe.
-- -----------------------------------------------------------------------------
create function public.create_group(
  p_name text,
  p_establishment_id uuid default null,
  p_establishment_name text default null,
  p_establishment_city text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_est uuid := p_establishment_id;
  v_group uuid;
  v_code text;
  v_created_today integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 80 then
    raise exception 'invalid_group_name' using errcode = '22023';
  end if;

  -- Garde-fou anti-abus : 10 classes créées par jour et par élève au plus.
  select count(*) into v_created_today from public.groups
  where created_by = v_uid and created_at > now() - interval '1 day';
  if v_created_today >= 10 then
    raise exception 'too_many_groups' using errcode = '54000';
  end if;

  if v_est is null then
    if char_length(btrim(coalesce(p_establishment_name, ''))) not between 2 and 120
       or char_length(btrim(coalesce(p_establishment_city, ''))) not between 1 and 80 then
      raise exception 'invalid_establishment' using errcode = '22023';
    end if;
    -- Réutilise l'établissement s'il existe déjà sous le même nom et la même ville.
    select e.id into v_est from public.establishments e
    where private.search_key(e.name) = private.search_key(btrim(p_establishment_name))
      and private.search_key(e.city) = private.search_key(btrim(p_establishment_city))
    limit 1;
    if v_est is null then
      insert into public.establishments (name, city, created_by)
      values (btrim(p_establishment_name), btrim(p_establishment_city), v_uid)
      returning id into v_est;
    end if;
  elsif not exists (select 1 from public.establishments where id = v_est) then
    raise exception 'establishment_not_found' using errcode = 'P0002';
  end if;

  loop
    v_code := private.random_invite_code();
    exit when not exists (select 1 from public.groups where invite_code = v_code);
  end loop;

  insert into public.groups (establishment_id, name, invite_code, invite_token, created_by)
  values (v_est, btrim(p_name), v_code, private.random_invite_token(), v_uid)
  returning id into v_group;

  insert into public.group_members (group_id, user_id, role) values (v_group, v_uid, 'admin');

  insert into public.channels (group_id, name, position, created_by) values
    (v_group, 'Maths', 0, v_uid),
    (v_group, 'Physique', 1, v_uid),
    (v_group, 'Français', 2, v_uid),
    (v_group, 'Anglais', 3, v_uid);

  return v_group;
end;
$$;

-- -----------------------------------------------------------------------------
-- Rejoindre une classe — une seule porte pour les trois chemins :
--   p_kind = 'token' (lien / QR), 'code' (XXX-XXX), 'id' (recherche).
-- Rejoindre une classe déjà rejointe ne fait rien. Renvoie l'id du groupe.
-- -----------------------------------------------------------------------------
create function public.join_group(p_kind text, p_value text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_group uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_kind = 'token' then
    select g.id into v_group from public.groups g where g.invite_token = p_value;
  elsif p_kind = 'code' then
    select g.id into v_group from public.groups g
    where g.invite_code = private.normalize_invite_code(p_value);
  elsif p_kind = 'id' then
    if p_value ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select g.id into v_group from public.groups g where g.id = p_value::uuid;
    end if;
  else
    raise exception 'invalid_join_kind' using errcode = '22023';
  end if;

  if v_group is null then
    raise exception 'group_not_found' using errcode = 'P0002';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (v_group, v_uid, 'member')
  on conflict (group_id, user_id) do nothing;

  return v_group;
end;
$$;

-- Nouveau lien et nouveau code (l'ancien cesse de marcher). Admin seulement.
create function public.regenerate_invite(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if not private.is_admin(p_group_id) then
    raise exception 'not_group_admin' using errcode = '42501';
  end if;
  loop
    v_code := private.random_invite_code();
    exit when not exists (select 1 from public.groups where invite_code = v_code);
  end loop;
  update public.groups
  set invite_code = v_code, invite_token = private.random_invite_token()
  where id = p_group_id;
end;
$$;

-- Recherche d'établissement (nom ou ville, sans accents), avec nombre de classes.
create function public.search_establishments(p_query text)
returns table (id uuid, name text, city text, groups_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.name, e.city,
    (select count(*)::integer from public.groups g where g.establishment_id = e.id)
  from public.establishments e
  where (select auth.uid()) is not null
    and char_length(btrim(coalesce(p_query, ''))) >= 2
    and private.search_key(e.name || ' ' || e.city) like '%' || private.search_key(btrim(p_query)) || '%'
  order by extensions.similarity(private.search_key(e.name || ' ' || e.city), private.search_key(btrim(p_query))) desc,
    e.name
  limit 10
$$;

-- Classes d'un établissement, sans leurs codes : nom, nombre de membres, et
-- si j'en fais déjà partie.
create function public.list_establishment_groups(p_establishment_id uuid)
returns table (id uuid, name text, member_count integer, is_member boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.name,
    (select count(*)::integer from public.group_members m where m.group_id = g.id),
    private.is_member(g.id)
  from public.groups g
  where (select auth.uid()) is not null and g.establishment_id = p_establishment_id
  order by g.name
  limit 100
$$;

-- -----------------------------------------------------------------------------
-- Focus : une session ouverte par élève ; durée validée = somme des écarts
-- entre heartbeats successifs quand l'écart est ≤ 60 s.
-- -----------------------------------------------------------------------------

-- Attribue les points de focus d'une session : +1 par tranche de 5 min validées,
-- dans la limite de 60 pts de focus par jour (heure de Paris). Les points
-- refusés par le plafond ne sont pas reportés.
create function private.award_focus_points(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.focus_sessions;
  v_due integer;
  v_today integer;
  v_grant integer;
begin
  select * into v_session from public.focus_sessions where id = p_session_id for update;
  v_due := floor(v_session.validated_seconds / 300.0)::integer - v_session.points_awarded;
  if v_due <= 0 then
    return;
  end if;
  select coalesce(sum(points), 0) into v_today from public.points_ledger
  where user_id = v_session.user_id and reason = 'focus'
    and created_at >= private.day_start(now());
  v_grant := least(v_due, greatest(0, 60 - v_today));
  if v_grant > 0 then
    insert into public.points_ledger (user_id, group_id, reason, points, focus_session_id)
    values (v_session.user_id, v_session.group_id, 'focus', v_grant, v_session.id);
  end if;
  update public.focus_sessions set points_awarded = points_awarded + v_due where id = v_session.id;
end;
$$;

-- Ferme la session ouverte de l'élève (s'il y en a une) à l'instant de son
-- dernier heartbeat : un onglet fermé sans « Arrêter » ne compte pas en plus.
create function private.close_open_focus(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.focus_sessions
  set ended_at = last_heartbeat_at
  where user_id = p_user_id and ended_at is null
$$;

create function public.focus_start(p_group_id uuid, p_channel_id uuid default null)
returns table (id uuid, started_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
  v_started timestamptz;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not private.is_member(p_group_id) then
    raise exception 'not_group_member' using errcode = '42501';
  end if;
  if p_channel_id is not null
     and not exists (select 1 from public.channels c where c.id = p_channel_id and c.group_id = p_group_id) then
    raise exception 'channel_not_found' using errcode = 'P0002';
  end if;
  perform private.close_open_focus(v_uid);
  insert into public.focus_sessions (user_id, group_id, channel_id)
  values (v_uid, p_group_id, p_channel_id)
  returning focus_sessions.id, focus_sessions.started_at into v_id, v_started;
  return query select v_id, v_started;
end;
$$;

-- Battement de cœur, envoyé toutes les 20 s quand la page est visible.
-- L'heure retenue est celle du serveur, jamais celle du navigateur.
create function public.focus_heartbeat(p_session_id uuid)
returns table (validated_seconds integer, active boolean)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_session public.focus_sessions;
  v_gap double precision;
begin
  select * into v_session from public.focus_sessions s
  where s.id = p_session_id and s.user_id = v_uid
  for update;
  if not found then
    raise exception 'focus_session_not_found' using errcode = 'P0002';
  end if;
  if v_session.ended_at is not null then
    return query select v_session.validated_seconds, false;
    return;
  end if;

  v_gap := extract(epoch from (now() - v_session.last_heartbeat_at));
  -- Anti-rafale : un heartbeat moins de 10 s après le précédent est ignoré.
  if v_gap < 10 then
    return query select v_session.validated_seconds, true;
    return;
  end if;

  update public.focus_sessions s
  set validated_seconds = s.validated_seconds + case when v_gap <= 60 then floor(v_gap)::integer else 0 end,
      last_heartbeat_at = now()
  where s.id = p_session_id;

  perform private.award_focus_points(p_session_id);

  return query select s.validated_seconds, true from public.focus_sessions s where s.id = p_session_id;
end;
$$;

-- Arrêt. p_ended_at = instant où la page a été quittée (si l'élève est parti
-- plus d'1 min) ; borné entre le dernier heartbeat et maintenant. Le dernier
-- tronçon n'est compté que s'il fait 60 s au plus.
create function public.focus_stop(p_session_id uuid, p_ended_at timestamptz default null)
returns table (validated_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_session public.focus_sessions;
  v_end timestamptz;
  v_gap double precision;
begin
  select * into v_session from public.focus_sessions s
  where s.id = p_session_id and s.user_id = v_uid
  for update;
  if not found then
    raise exception 'focus_session_not_found' using errcode = 'P0002';
  end if;
  if v_session.ended_at is null then
    v_end := greatest(v_session.last_heartbeat_at, least(coalesce(p_ended_at, now()), now()));
    v_gap := extract(epoch from (v_end - v_session.last_heartbeat_at));
    update public.focus_sessions s
    set ended_at = v_end,
        validated_seconds = s.validated_seconds + case when v_gap <= 60 then floor(v_gap)::integer else 0 end,
        last_heartbeat_at = v_end
    where s.id = p_session_id;
    perform private.award_focus_points(p_session_id);
  end if;
  return query select s.validated_seconds from public.focus_sessions s where s.id = p_session_id;
end;
$$;

-- Focus cumulé aujourd'hui (heure de Paris) par les membres d'une classe, en secondes.
create function public.group_focus_today(p_group_id uuid)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_member(p_group_id) then
    raise exception 'not_group_member' using errcode = '42501';
  end if;
  return (
    select coalesce(sum(s.validated_seconds), 0)::integer
    from public.focus_sessions s
    where s.group_id = p_group_id and s.started_at >= private.day_start(now())
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Points : total personnel et « Top contributeur » (3 premiers sur 30 jours).
-- Une fonction plutôt qu'une vue : une vue « security invoker » ne verrait que
-- mes propres points ; une vue « definer » exposerait tous les groupes.
-- -----------------------------------------------------------------------------
create function public.my_points_total()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(points), 0)::integer from public.points_ledger
  where user_id = (select auth.uid())
$$;

create function public.top_contributors(p_group_id uuid)
returns table (user_id uuid, first_name text, points integer, rank integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not private.is_member(p_group_id) then
    raise exception 'not_group_member' using errcode = '42501';
  end if;
  return query
    select l.user_id, p.first_name, sum(l.points)::integer as pts,
      (rank() over (order by sum(l.points) desc))::integer
    from public.points_ledger l
    join public.profiles p on p.id = l.user_id
    join public.group_members m on m.group_id = l.group_id and m.user_id = l.user_id
    where l.group_id = p_group_id and l.created_at >= now() - interval '30 days'
    group by l.user_id, p.first_name
    order by pts desc, p.first_name
    limit 3;
end;
$$;

-- -----------------------------------------------------------------------------
-- Cours IA : seuil (source unique de la règle), état de la séance.
-- Seuil : 3 fiches prêtes, ou 1 polycopié du prof prêt + 1 autre fiche prête.
-- -----------------------------------------------------------------------------
create function private.course_missing_notes(p_ready integer, p_teacher_ready integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when p_teacher_ready >= 1 then greatest(0, 2 - p_ready)
    else greatest(0, 3 - p_ready)
  end
$$;

-- security invoker : la RLS s'applique, un non-membre obtient des zéros.
create function public.session_course_progress(p_session_id uuid)
returns table (
  ready_count integer,
  teacher_ready_count integer,
  pending_count integer,
  missing integer,
  latest_version integer,
  latest_generated_at timestamptz,
  latest_ready_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  with t as (
    select
      count(*) filter (where nt.status = 'ready')::integer as ready,
      count(*) filter (where nt.status = 'ready' and n.is_teacher_doc)::integer as teacher_ready,
      count(*) filter (where nt.status = 'pending')::integer as pending,
      max(nt.updated_at) filter (where nt.status = 'ready') as last_ready
    from public.notes n
    join public.note_transcriptions nt on nt.note_id = n.id
    where n.session_id = p_session_id
  ), c as (
    select max(version) as v, max(generated_at) as at from public.ai_courses where session_id = p_session_id
  )
  select t.ready, t.teacher_ready, t.pending,
    private.course_missing_notes(t.ready, t.teacher_ready),
    c.v, c.at, t.last_ready
  from t, c
$$;

-- Prend le verrou de génération du cours d'une séance (serveur seul).
-- Refuse si une génération tourne (bail de 5 min), si la dernière a démarré il
-- y a moins de 10 min (p_force = demande d'un admin : 1 min), ou si rien de
-- nouveau n'est arrivé depuis la dernière version.
create function public.claim_course_generation(p_session_id uuid, p_force boolean default false)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_progress record;
  v_state public.course_generation_state;
  v_min_interval interval := case when p_force then interval '1 minute' else interval '10 minutes' end;
begin
  select * into v_progress from public.session_course_progress(p_session_id);
  if v_progress.missing > 0 then
    return false;
  end if;
  if not p_force and v_progress.latest_generated_at is not null
     and v_progress.latest_ready_at <= v_progress.latest_generated_at then
    return false;
  end if;

  insert into public.course_generation_state (session_id) values (p_session_id)
  on conflict (session_id) do nothing;
  select * into v_state from public.course_generation_state where session_id = p_session_id for update;

  if v_state.lease_until is not null and v_state.lease_until > now() then
    return false;
  end if;
  if v_state.last_started_at is not null and v_state.last_started_at > now() - v_min_interval then
    return false;
  end if;

  update public.course_generation_state
  set last_started_at = now(), lease_until = now() + interval '5 minutes', last_error = null
  where session_id = p_session_id;
  return true;
end;
$$;

create function public.release_course_generation(p_session_id uuid, p_error text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.course_generation_state
  set lease_until = null, last_error = left(p_error, 500)
  where session_id = p_session_id
$$;

-- Insère une nouvelle version du cours (numéro calculé ici, sans trou ni doublon).
create function public.insert_ai_course(
  p_session_id uuid, p_payload jsonb, p_note_ids uuid[], p_model text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_session_id::text, 0));
  select coalesce(max(version), 0) + 1 into v_version from public.ai_courses where session_id = p_session_id;
  insert into public.ai_courses (session_id, version, payload, notes_count, note_ids, model)
  values (p_session_id, v_version, p_payload, cardinality(p_note_ids), p_note_ids, p_model);
  return v_version;
end;
$$;

-- Prend une fiche à transcrire (serveur seul) : évite deux lectures en même
-- temps, relance une lecture bloquée après 3 min, abandonne après 5 essais.
-- Une fiche « illisible » peut être relue (bouton « Relancer la lecture »).
create function public.claim_transcription(p_note_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Lecture interrompue 5 fois : on abandonne proprement (statut visible « échouée »).
  update public.note_transcriptions
  set status = 'failed', error_code = 'too_many_attempts', updated_at = now()
  where note_id = p_note_id and status = 'pending' and attempts >= 5
    and started_at < now() - interval '3 minutes';

  -- Repasse en « pending » pendant la lecture : la fiche affiche « En cours de
  -- lecture… » et une deuxième demande est refusée tant que le bail court.
  update public.note_transcriptions
  set status = 'pending', started_at = now(), attempts = attempts + 1, updated_at = now()
  where note_id = p_note_id
    and status in ('pending', 'failed', 'unreadable')
    and attempts < 5
    and (started_at is null or status <> 'pending' or started_at < now() - interval '3 minutes');
  return found;
end;
$$;

-- Quota de questions à l'IA : enregistre la question seulement s'il reste du
-- quota aujourd'hui (heure de Paris). Renvoie l'id du message, ou null.
create function public.consume_ai_question(
  p_user_id uuid, p_session_id uuid, p_content text, p_daily_limit integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 1));
  select count(*) into v_count from public.ai_messages
  where user_id = p_user_id and role = 'user' and created_at >= private.day_start(now());
  if v_count >= p_daily_limit then
    return null;
  end if;
  insert into public.ai_messages (session_id, user_id, role, content)
  values (p_session_id, p_user_id, 'user', p_content)
  returning id into v_id;
  return v_id;
end;
$$;

create function public.ai_questions_left(p_daily_limit integer)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select greatest(0, p_daily_limit - count(*))::integer from public.ai_messages
  where user_id = (select auth.uid()) and role = 'user' and created_at >= private.day_start(now())
$$;

-- -----------------------------------------------------------------------------
-- Droits d'exécution : chaque fonction est accordée explicitement.
-- -----------------------------------------------------------------------------
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon;

grant execute on function
  public.create_group(text, uuid, text, text),
  public.join_group(text, text),
  public.regenerate_invite(uuid),
  public.search_establishments(text),
  public.list_establishment_groups(uuid),
  public.focus_start(uuid, uuid),
  public.focus_heartbeat(uuid),
  public.focus_stop(uuid, timestamptz),
  public.group_focus_today(uuid),
  public.my_points_total(),
  public.top_contributors(uuid),
  public.session_course_progress(uuid),
  public.ai_questions_left(integer)
  to authenticated;

-- Fonctions réservées au serveur (clé de service).
grant execute on function
  public.claim_course_generation(uuid, boolean),
  public.release_course_generation(uuid, text),
  public.insert_ai_course(uuid, jsonb, uuid[], text),
  public.claim_transcription(uuid),
  public.consume_ai_question(uuid, uuid, text, integer),
  public.session_course_progress(uuid)
  to service_role;

-- Fonctions privées appelées par les règles d'accès et les fonctions ci-dessus.
grant execute on function private.course_missing_notes(integer, integer), private.normalize_invite_code(text)
  to authenticated, service_role;
