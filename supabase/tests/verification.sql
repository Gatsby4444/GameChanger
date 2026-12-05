-- =============================================================================
-- VBA — vérification des règles en base, sous l'identité d'élèves fictifs.
-- Tout se passe dans UNE transaction annulée à la fin (rollback) : rien ne reste.
-- Lancer : npx supabase db query --remote --file supabase/tests/verification.sql
-- Résultat attendu : la dernière ligne affiche « TOUTES LES VÉRIFICATIONS PASSENT ».
-- Une règle cassée arrête le script avec « ÉCHEC : … ».
-- =============================================================================
begin;

-- Élèves fictifs A (crée la classe), B (rejoint), C (reste dehors).
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token)
values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'a@verif.vba.test', '', '{"first_name":"Alice"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'b@verif.vba.test', '', '{"given_name":"Bruno"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'c@verif.vba.test', '', '{}', now(), now(), '', '', '', '');

do $$ begin
  if (select first_name from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000002') is distinct from 'Bruno' then
    raise exception 'ÉCHEC : le prénom Google (given_name) n''est pas repris dans le profil';
  end if;
end $$;

-- ---------------------------------------------------------------- A crée la classe
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare v_group uuid;
begin
  v_group := public.create_group('Classe vérif', null, 'Lycée Vérification', 'Testville');
  perform set_config('verif.group', v_group::text, true);
  if (select count(*) from public.channels where group_id = v_group) <> 4 then
    raise exception 'ÉCHEC : les 4 salons par défaut ne sont pas créés';
  end if;
  if (select role from public.group_members where group_id = v_group and user_id = (select auth.uid())) <> 'admin' then
    raise exception 'ÉCHEC : le créateur n''est pas admin';
  end if;
  if (select invite_code from public.groups where id = v_group) !~ '^[A-HJ-NP-Z2-9]{6}$' then
    raise exception 'ÉCHEC : code d''invitation hors alphabet';
  end if;
end $$;

-- ---------------------------------------------------------------- C, non membre, ne voit rien
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
declare v_group uuid := current_setting('verif.group')::uuid;
begin
  if exists (select 1 from public.groups where id = v_group) then raise exception 'ÉCHEC : un non-membre voit la classe'; end if;
  if exists (select 1 from public.channels where group_id = v_group) then raise exception 'ÉCHEC : un non-membre voit les salons'; end if;
  if exists (select 1 from public.group_members where group_id = v_group) then raise exception 'ÉCHEC : un non-membre voit les membres'; end if;
  begin
    insert into public.channels (group_id, name, created_by) values (v_group, 'Intrus', (select auth.uid()));
    raise exception 'ÉCHEC : un non-membre crée un salon';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.regenerate_invite(v_group);
    raise exception 'ÉCHEC : un non-membre régénère le code';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------------------------------------------------------------- B rejoint par code (saisie minuscule avec tiret)
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare
  v_group uuid := current_setting('verif.group')::uuid;
  v_code text;
  v_session uuid;
  v_note uuid := 'bbbbbbbb-0000-4000-8000-000000000001';
begin
  reset role;
  select invite_code into v_code from public.groups where id = v_group;
  set local role authenticated;
  if public.join_group('code', lower(left(v_code, 3) || '-' || right(v_code, 3))) <> v_group then
    raise exception 'ÉCHEC : adhésion par code';
  end if;
  if not exists (select 1 from public.groups where id = v_group) then raise exception 'ÉCHEC : le membre ne voit pas sa classe'; end if;

  insert into public.sessions (channel_id, session_date, title, created_by)
  select id, current_date, 'Séance vérif', (select auth.uid()) from public.channels where group_id = v_group and name = 'Maths'
  returning id into v_session;
  perform set_config('verif.session', v_session::text, true);

  insert into public.notes (id, session_id, author_id, source, text_content)
  values (v_note, v_session, (select auth.uid()), 'text', 'Définition : une suite converge si elle admet une limite finie.');

  if (select status from public.note_transcriptions where note_id = v_note) <> 'ready' then
    raise exception 'ÉCHEC : une fiche texte n''est pas prête tout de suite';
  end if;
  if public.my_points_total() <> 15 then raise exception 'ÉCHEC : +15 pour une fiche lisible (obtenu %)', public.my_points_total(); end if;

  begin
    insert into public.note_thanks (note_id, user_id) values (v_note, (select auth.uid()));
    raise exception 'ÉCHEC : merci à sa propre fiche accepté';
  exception when invalid_parameter_value then null;
  end;

  begin
    update public.note_transcriptions set status = 'ready' where note_id = v_note;
    raise exception 'ÉCHEC : un élève modifie une transcription';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.points_ledger (user_id, group_id, reason, points, note_id) values ((select auth.uid()), v_group, 'note_ready', 15, v_note);
    raise exception 'ÉCHEC : un élève écrit des points';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.notes (session_id, author_id, source, storage_paths)
    values (v_session, (select auth.uid()), 'photo', array['autre-groupe/x/y/1.jpg']);
    raise exception 'ÉCHEC : chemin de stockage hors de la classe accepté';
  exception when invalid_parameter_value then null;
  end;
  -- Insertion d'une fiche au nom d'un autre élève.
  begin
    insert into public.notes (session_id, author_id, source, text_content)
    values (v_session, 'aaaaaaaa-0000-4000-8000-000000000001', 'text', 'Usurpation de l''auteur de la fiche, refusée.');
    raise exception 'ÉCHEC : fiche publiée au nom d''un autre';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------------------------------------------------------------- A dit merci à B ; ne voit pas les points de B
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare v_rows integer;
begin
  insert into public.note_thanks (note_id, user_id) values ('bbbbbbbb-0000-4000-8000-000000000001', (select auth.uid()));
  if exists (select 1 from public.points_ledger where user_id = 'aaaaaaaa-0000-4000-8000-000000000002') then
    raise exception 'ÉCHEC : un élève lit les points d''un autre';
  end if;
  if (select count(*) from public.top_contributors(current_setting('verif.group')::uuid)) < 1 then
    raise exception 'ÉCHEC : top contributeurs vide';
  end if;
  update public.profiles set first_name = 'Pirate' where id = 'aaaaaaaa-0000-4000-8000-000000000002';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then raise exception 'ÉCHEC : un élève modifie le profil d''un autre'; end if;
end $$;

-- C ne peut pas déposer de fichier dans le dossier de la classe ; B (membre) si.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}';
do $$ begin
  begin
    insert into storage.objects (bucket_id, name, owner_id)
    values ('notes', current_setting('verif.group') || '/' || current_setting('verif.session') || '/x/1.jpg', (select auth.uid())::text);
    raise exception 'ÉCHEC : un non-membre dépose un fichier';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------------------------------------------------------------- B : merci reçu, focus, plafond
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare
  v_group uuid := current_setting('verif.group')::uuid;
  v_focus uuid;
  v_validated integer;
begin
  if public.my_points_total() <> 17 then raise exception 'ÉCHEC : +2 pour un merci reçu (total %)', public.my_points_total(); end if;

  insert into storage.objects (bucket_id, name, owner_id)
  values ('notes', v_group || '/' || current_setting('verif.session') || '/x/1.jpg', (select auth.uid())::text);

  select id into v_focus from public.focus_start(v_group, null);

  -- Battement 30 s après le précédent : compté.
  reset role;
  update public.focus_sessions set last_heartbeat_at = now() - interval '30 seconds' where id = v_focus;
  set local role authenticated;
  select validated_seconds into v_validated from public.focus_heartbeat(v_focus);
  if v_validated <> 30 then raise exception 'ÉCHEC : 30 s validées attendues (obtenu %)', v_validated; end if;

  -- Trou de 90 s : exclu.
  reset role;
  update public.focus_sessions set last_heartbeat_at = now() - interval '90 seconds' where id = v_focus;
  set local role authenticated;
  select validated_seconds into v_validated from public.focus_heartbeat(v_focus);
  if v_validated <> 30 then raise exception 'ÉCHEC : un trou > 60 s a été compté (obtenu %)', v_validated; end if;

  -- Rafale : un battement immédiat est ignoré.
  select validated_seconds into v_validated from public.focus_heartbeat(v_focus);
  if v_validated <> 30 then raise exception 'ÉCHEC : rafale de heartbeats comptée'; end if;

  -- 10 min validées => +2 ; puis énorme durée => plafond 60 pts de focus par jour.
  reset role;
  update public.focus_sessions set validated_seconds = 580, last_heartbeat_at = now() - interval '20 seconds' where id = v_focus;
  set local role authenticated;
  perform public.focus_heartbeat(v_focus);
  if public.my_points_total() <> 19 then raise exception 'ÉCHEC : +1 par 5 min (total %)', public.my_points_total(); end if;

  reset role;
  update public.focus_sessions set validated_seconds = 300 * 500, last_heartbeat_at = now() - interval '20 seconds' where id = v_focus;
  set local role authenticated;
  perform public.focus_heartbeat(v_focus);
  if (select sum(points) from public.points_ledger where reason = 'focus') <> 60 then
    raise exception 'ÉCHEC : plafond de 60 pts de focus par jour non respecté';
  end if;

  select validated_seconds into v_validated from public.focus_stop(v_focus, now() + interval '1 hour');
  if (select ended_at from public.focus_sessions where id = v_focus) > now() then
    raise exception 'ÉCHEC : une fin de session dans le futur est acceptée';
  end if;

  if public.group_focus_today(v_group) < 30 then raise exception 'ÉCHEC : focus cumulé de la classe'; end if;
end $$;

-- ---------------------------------------------------------------- quota de questions (fonction serveur)
reset role;
do $$
declare v_session uuid := current_setting('verif.session')::uuid;
begin
  if public.consume_ai_question('aaaaaaaa-0000-4000-8000-000000000002', v_session, 'Q1', 2) is null
     or public.consume_ai_question('aaaaaaaa-0000-4000-8000-000000000002', v_session, 'Q2', 2) is null then
    raise exception 'ÉCHEC : quota refusé trop tôt';
  end if;
  if public.consume_ai_question('aaaaaaaa-0000-4000-8000-000000000002', v_session, 'Q3', 2) is not null then
    raise exception 'ÉCHEC : quota dépassé accepté';
  end if;
end $$;

-- Les fonctions serveur ne sont pas appelables par un élève.
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$ begin
  begin
    perform public.consume_ai_question((select auth.uid()), current_setting('verif.session')::uuid, 'x', 1000);
    raise exception 'ÉCHEC : un élève appelle une fonction réservée au serveur';
  exception when insufficient_privilege then null;
  end;
  -- Ses messages IA ne sont visibles que par lui.
  if (select count(*) from public.ai_messages) <> 2 then raise exception 'ÉCHEC : B ne voit pas ses 2 questions'; end if;
end $$;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$ begin
  if exists (select 1 from public.ai_messages) then raise exception 'ÉCHEC : un élève lit les questions d''un autre'; end if;
end $$;


-- ---------------------------------------------------------------- rôle admin
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare v_group uuid := current_setting('verif.group')::uuid; v_rows integer;
begin
  update public.groups set name = 'Piratée' where id = v_group;
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then raise exception 'ÉCHEC : un membre renomme la classe'; end if;
  begin
    perform public.set_member_role(v_group, (select auth.uid()), 'admin');
    raise exception 'ÉCHEC : un membre se nomme admin';
  exception when insufficient_privilege then null;
  end;
end $$;

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare v_group uuid := current_setting('verif.group')::uuid; v_rows integer;
begin
  update public.groups set name = 'Classe renommée' where id = v_group;
  get diagnostics v_rows = row_count;
  if v_rows <> 1 then raise exception 'ÉCHEC : l''admin ne peut pas renommer la classe'; end if;
  -- Dernier admin : ne peut ni partir ni perdre son rôle.
  begin
    delete from public.group_members where group_id = v_group and user_id = (select auth.uid());
    raise exception 'ÉCHEC : le dernier admin quitte la classe';
  exception when check_violation then null;
  end;
  begin
    perform public.set_member_role(v_group, (select auth.uid()), 'member');
    raise exception 'ÉCHEC : le dernier admin perd son rôle';
  exception when check_violation then null;
  end;
  -- Nommer B admin, puis A peut redevenir simple membre.
  perform public.set_member_role(v_group, 'aaaaaaaa-0000-4000-8000-000000000002', 'admin');
  perform public.set_member_role(v_group, (select auth.uid()), 'member');
  if (select role from public.group_members where group_id = v_group and user_id = (select auth.uid())) <> 'member' then
    raise exception 'ÉCHEC : changement de rôle';
  end if;
end $$;

-- B (désormais admin) fusionne deux séances et retire une page d'une fiche.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare
  v_group uuid := current_setting('verif.group')::uuid;
  v_target uuid := current_setting('verif.session')::uuid;
  v_source uuid;
  v_note uuid := 'bbbbbbbb-0000-4000-8000-000000000002';
  v_path text;
begin
  insert into public.sessions (channel_id, session_date, title, created_by)
  select channel_id, session_date, 'Doublon', (select auth.uid()) from public.sessions where id = v_target
  returning id into v_source;
  insert into public.notes (id, session_id, author_id, source, storage_paths)
  values (v_note, v_source, (select auth.uid()), 'photo',
    array[v_group || '/' || v_source || '/' || v_note || '/1.jpg', v_group || '/' || v_source || '/' || v_note || '/2.jpg']);

  v_path := public.remove_note_page(v_note, 2);
  if v_path not like '%/2.jpg' or (select page_count from public.notes where id = v_note) <> 1 then
    raise exception 'ÉCHEC : retrait d''une page';
  end if;
  begin
    perform public.remove_note_page(v_note, 1);
    raise exception 'ÉCHEC : retrait de la dernière page d''une fiche';
  exception when invalid_parameter_value then null;
  end;

  perform public.merge_sessions(v_source, v_target);
  if exists (select 1 from public.sessions where id = v_source)
     or (select session_id from public.notes where id = v_note) <> v_target then
    raise exception 'ÉCHEC : fusion de séances';
  end if;
end $$;

-- C (non membre) ne peut rien de tout cela.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}';
do $$ begin
  begin
    perform public.remove_note_page('bbbbbbbb-0000-4000-8000-000000000002', 1);
    raise exception 'ÉCHEC : un non-membre retire une page';
  exception when no_data_found then null;
  end;
end $$;

reset role;
select 'TOUTES LES VÉRIFICATIONS PASSENT' as resultat;
rollback;
