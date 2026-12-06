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
-- Oublie les calculs gardés en mémoire par l'administrateur : sans ça, Postgres
-- ne revérifie pas les droits de l'élève sur les fonctions appelées (ERREURS P10).
discard plans;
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

-- ---------------------------------------------------------------- modules de questions : quota et création (fonction serveur)
reset role;
do $$
declare
  v_session uuid := current_setting('verif.session')::uuid;
  v_a uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  v_b uuid := 'aaaaaaaa-0000-4000-8000-000000000002';
  v_thread uuid;
  v_private uuid;
  v_a_thread uuid;
  v_source uuid;
  v_merge_thread uuid;
begin
  -- B pose une 1re question : un module partagé et anonyme est créé.
  select r.thread_id into v_thread
  from public.consume_ai_question(v_b, v_session, 'Pourquoi le critère de Riemann ?', 2, true, true) r;
  if v_thread is null then raise exception 'ÉCHEC : quota refusé trop tôt'; end if;
  if (select r.thread_id from public.consume_ai_question(v_b, v_session, 'Et pour a = 1 ?', 2, true, false, v_thread) r)
     is distinct from v_thread then
    raise exception 'ÉCHEC : la 2e question ne rejoint pas son module';
  end if;
  if exists (select 1 from public.consume_ai_question(v_b, v_session, 'Q3', 2, true, false)) then
    raise exception 'ÉCHEC : quota dépassé accepté';
  end if;
  -- Personne n'écrit dans le module d'un autre.
  begin
    perform public.consume_ai_question(v_a, v_session, 'Intrus', 10, true, false, v_thread);
    raise exception 'ÉCHEC : écrire dans le module d''un autre';
  exception when no_data_found then null;
  end;

  -- Une séance à fusionner plus tard, avec un module.
  insert into public.sessions (channel_id, session_date, title, created_by)
  select channel_id, session_date, 'Doublon modules', v_b from public.sessions where id = v_session
  returning id into v_source;
  select r.thread_id into v_merge_thread
  from public.consume_ai_question(v_b, v_source, 'Question à déplacer', 10, true, false) r;

  -- Réponse de l'IA : sa séance est toujours celle du module, même si on en donne une autre.
  insert into public.ai_messages (thread_id, session_id, user_id, role, content)
  values (v_thread, v_source, v_b, 'assistant', 'Parce que l''intégrale converge si a > 1.');
  if exists (select 1 from public.ai_messages where thread_id = v_thread and session_id <> v_session) then
    raise exception 'ÉCHEC : un message rangé dans une autre séance que son module';
  end if;

  -- Un module privé de B, et un module partagé (non anonyme) de A.
  select r.thread_id into v_private
  from public.consume_ai_question(v_b, v_session, 'Question privée', 10, false, false) r;
  select r.thread_id into v_a_thread
  from public.consume_ai_question(v_a, v_session, 'Question d''Alice', 10, true, false) r;

  perform set_config('verif.thread', v_thread::text, true);
  perform set_config('verif.private_thread', v_private::text, true);
  perform set_config('verif.a_thread', v_a_thread::text, true);
  perform set_config('verif.merge_source', v_source::text, true);
  perform set_config('verif.merge_thread', v_merge_thread::text, true);
end $$;

-- Les élèves n'ont aucun accès direct aux tables des modules : l'auteur d'un
-- module anonyme n'est lisible par personne.
discard plans;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare
  v_session uuid := current_setting('verif.session')::uuid;
begin
  begin
    perform 1 from public.ai_messages limit 1;
    raise exception 'ÉCHEC : lecture directe des messages IA';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.ai_threads limit 1;
    raise exception 'ÉCHEC : lecture directe des modules (et de leur auteur)';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.ai_thread_useful limit 1;
    raise exception 'ÉCHEC : lecture directe des « Utile »';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.consume_ai_question((select auth.uid()), v_session, 'x', 1000, true, false);
    raise exception 'ÉCHEC : un élève appelle une fonction réservée au serveur';
  exception when insufficient_privilege then null;
  end;
  -- B voit ses 2 modules de la séance et celui (partagé) de A.
  if (select count(*) from public.list_session_threads(v_session)) <> 3
     or (select count(*) from public.list_session_threads(v_session) l where l.is_mine) <> 2 then
    raise exception 'ÉCHEC : modules visibles par leur auteur';
  end if;
  -- 4 questions posées aujourd'hui (la question refusée par le quota ne compte pas).
  if public.ai_questions_left(30) <> 26 then raise exception 'ÉCHEC : questions restantes'; end if;
  begin
    perform public.toggle_thread_useful(current_setting('verif.thread')::uuid);
    raise exception 'ÉCHEC : « Utile » sur son propre module';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.set_thread_hidden(current_setting('verif.a_thread')::uuid, true);
    raise exception 'ÉCHEC : un membre masque un module';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.set_thread_visibility(current_setting('verif.a_thread')::uuid, false, true);
    raise exception 'ÉCHEC : changer la visibilité du module d''un autre';
  exception when no_data_found then null;
  end;
end $$;

-- A (admin) : ne voit pas le module privé de B ; le module anonyme ne dit pas qui l'a écrit.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare
  v_session uuid := current_setting('verif.session')::uuid;
  v_thread uuid := current_setting('verif.thread')::uuid;
  v_row record;
  v_fork uuid;
begin
  if (select count(*) from public.list_session_threads(v_session)) <> 2 then
    raise exception 'ÉCHEC : un module privé est visible par la classe';
  end if;
  select * into v_row from public.list_session_threads(v_session) l where l.id = v_thread;
  if v_row.author_name is not null or v_row.is_mine or not v_row.anonymous or v_row.question_count <> 2
     or v_row.first_question <> 'Pourquoi le critère de Riemann ?' then
    raise exception 'ÉCHEC : module anonyme (auteur visible ou résumé faux)';
  end if;
  if exists (select 1 from public.get_thread_messages(current_setting('verif.private_thread')::uuid)) then
    raise exception 'ÉCHEC : lire les messages d''un module privé';
  end if;
  if (select count(*) from public.get_thread_messages(v_thread)) <> 3 then
    raise exception 'ÉCHEC : messages d''un module partagé';
  end if;

  -- Recherche par mots, sans accents ni majuscules.
  if not exists (select 1 from public.list_session_threads(v_session, array['CRITERE', 'zzz']) l where l.id = v_thread) then
    raise exception 'ÉCHEC : recherche sans accents';
  end if;
  if exists (select 1 from public.list_session_threads(v_session, array['zzzz'])) then
    raise exception 'ÉCHEC : recherche trop large';
  end if;

  -- « Utile » : une fois, compté.
  if not public.toggle_thread_useful(v_thread) then raise exception 'ÉCHEC : « Utile »'; end if;
  select * into v_row from public.list_session_threads(v_session) l where l.id = v_thread;
  if v_row.useful_count <> 1 or not v_row.useful_by_me then raise exception 'ÉCHEC : compte des « Utile »'; end if;

  -- Continuer de mon côté : copie privée, hors quota (A a posé 1 question aujourd'hui).
  v_fork := public.fork_thread(v_thread);
  if (select count(*) from public.get_thread_messages(v_fork)) <> 3 or public.ai_questions_left(30) <> 29 then
    raise exception 'ÉCHEC : continuer de mon côté (copie ou quota)';
  end if;
  select * into v_row from public.list_session_threads(v_session) l where l.id = v_fork;
  if not v_row.is_mine or v_row.shared or not v_row.forked or v_row.question_count <> 2 then
    raise exception 'ÉCHEC : le module copié doit être à moi et privé';
  end if;
  begin
    perform public.fork_thread(v_fork);
    raise exception 'ÉCHEC : continuer son propre module';
  exception when invalid_parameter_value then null;
  end;

  -- Masquer (admin) : B ne verra plus le module de A ; l'admin le voit encore.
  perform public.set_thread_hidden(current_setting('verif.a_thread')::uuid, true);
  perform public.set_thread_hidden(v_thread, true);
  if not (select l.hidden from public.list_session_threads(v_session) l where l.id = v_thread) then
    raise exception 'ÉCHEC : un admin ne voit plus le module masqué';
  end if;
  if public.toggle_thread_useful(v_thread) then raise exception 'ÉCHEC : retirer « Utile »'; end if;
end $$;

-- B : son module masqué reste visible pour lui ; celui de A ne l'est plus.
-- Il lève l'anonymat : son prénom apparaît pour la classe.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare
  v_session uuid := current_setting('verif.session')::uuid;
begin
  if (select count(*) from public.list_session_threads(v_session)) <> 2
     or not (select l.hidden from public.list_session_threads(v_session) l where l.id = current_setting('verif.thread')::uuid) then
    raise exception 'ÉCHEC : module masqué (auteur ou autre membre)';
  end if;
  perform public.set_thread_visibility(current_setting('verif.thread')::uuid, true, false);
end $$;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$ begin
  if (select l.author_name from public.list_session_threads(current_setting('verif.session')::uuid) l
      where l.id = current_setting('verif.thread')::uuid) is distinct from 'Bruno' then
    raise exception 'ÉCHEC : prénom de l''auteur d''un module non anonyme';
  end if;
end $$;

-- C (hors de la classe) : rien.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}';
do $$ begin
  if exists (select 1 from public.list_session_threads(current_setting('verif.session')::uuid))
     or exists (select 1 from public.get_thread_messages(current_setting('verif.thread')::uuid)) then
    raise exception 'ÉCHEC : un non-membre lit les modules';
  end if;
  begin
    perform public.fork_thread(current_setting('verif.thread')::uuid);
    raise exception 'ÉCHEC : un non-membre recopie un module';
  exception when no_data_found then null;
  end;
  begin
    perform public.toggle_thread_useful(current_setting('verif.thread')::uuid);
    raise exception 'ÉCHEC : un non-membre dit « Utile »';
  exception when no_data_found then null;
  end;
end $$;

-- ---------------------------------------------------------------- fiches anonymes et photos de profil
discard plans;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare v_note uuid := 'cccccccc-0000-4000-8000-000000000001';
begin
  insert into public.notes (id, session_id, author_id, source, text_content, title, anonymous)
  values (v_note, current_setting('verif.session')::uuid, (select auth.uid()), 'text',
    'Une fiche publiée en anonyme par Bruno, assez longue.', 'Ma fiche secrète', true);
  -- L'auteur voit que c'est la sienne, sans que son prénom soit renvoyé.
  if not exists (select 1 from public.list_group_notes(current_setting('verif.group')::uuid) l
                 where l.id = v_note and l.is_mine and l.can_delete and l.author_name is null and l.title = 'Ma fiche secrète') then
    raise exception 'ÉCHEC : fiche anonyme vue par son auteur';
  end if;
  update public.profiles set avatar_url = (select auth.uid())::text || '/photo.jpg' where id = (select auth.uid());
end $$;

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare v_note uuid := 'cccccccc-0000-4000-8000-000000000001';
begin
  -- La colonne de l'auteur n'est plus lisible directement…
  begin
    perform n.author_id from public.notes n where n.id = v_note;
    raise exception 'ÉCHEC : lecture directe de l''auteur d''une fiche';
  exception when insufficient_privilege then null;
  end;
  -- … les autres colonnes le restent.
  if (select n.title from public.notes n where n.id = v_note) <> 'Ma fiche secrète' then
    raise exception 'ÉCHEC : lecture des colonnes ordinaires d''une fiche';
  end if;
  -- … et la liste ne donne ni prénom ni photo pour une fiche anonyme.
  if not exists (select 1 from public.list_group_notes(current_setting('verif.group')::uuid) l
                 where l.id = v_note and not l.is_mine and l.author_name is null and l.author_avatar is null) then
    raise exception 'ÉCHEC : l''auteur d''une fiche anonyme est visible';
  end if;
  -- Une fiche non anonyme montre son auteur.
  if not exists (select 1 from public.list_group_notes(current_setting('verif.group')::uuid) l
                 where not l.anonymous and l.author_name is not null) then
    raise exception 'ÉCHEC : auteur d''une fiche non anonyme';
  end if;
  -- A (admin) retire la photo de profil de B.
  if public.remove_member_avatar(current_setting('verif.group')::uuid, 'aaaaaaaa-0000-4000-8000-000000000002')
     is distinct from 'aaaaaaaa-0000-4000-8000-000000000002/photo.jpg' then
    raise exception 'ÉCHEC : un admin retire une photo de profil';
  end if;
end $$;

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$ begin
  begin
    perform public.remove_member_avatar(current_setting('verif.group')::uuid, 'aaaaaaaa-0000-4000-8000-000000000001');
    raise exception 'ÉCHEC : un membre retire la photo d''un autre';
  exception when insufficient_privilege then null;
  end;
end $$;

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}';
do $$ begin
  if exists (select 1 from public.list_group_notes(current_setting('verif.group')::uuid)) then
    raise exception 'ÉCHEC : un non-membre lit les fiches';
  end if;
end $$;

-- ---------------------------------------------------------------- amis, focus des amis, fil de la classe
reset role;
-- Deux versions du cours de la même séance (le fil ne doit en montrer qu'une).
insert into public.ai_courses (session_id, version, payload, notes_count, note_ids, model)
select current_setting('verif.session')::uuid, v, '{}'::jsonb, 1, '{}', 'test'
from generate_series(1, 2) as v
on conflict do nothing;
discard plans;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}';
do $$ begin
  -- C (hors de la classe) reçoit un identifiant dès qu'il a un prénom.
  update public.profiles set first_name = 'Chloé' where id = (select auth.uid());
  if (select handle from public.profiles where id = (select auth.uid())) !~ '^chloe[0-9]{4}$' then
    raise exception 'ÉCHEC : identifiant fabriqué à partir du prénom';
  end if;
  perform set_config('verif.c_handle', (select handle from public.profiles where id = (select auth.uid())), true);
end $$;

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare
  v_c uuid := 'aaaaaaaa-0000-4000-8000-000000000003';
  v_handle text := current_setting('verif.c_handle');
begin
  if exists (select 1 from public.profiles where id = v_c) then
    raise exception 'ÉCHEC : profil d''un inconnu lisible';
  end if;
  begin
    perform 1 from public.friendships limit 1;
    raise exception 'ÉCHEC : lecture directe des amitiés';
  exception when insufficient_privilege then null;
  end;
  if (select relation from public.find_profile_by_handle('@' || upper(v_handle))) is distinct from 'none' then
    raise exception 'ÉCHEC : trouver un élève par son identifiant exact';
  end if;
  if exists (select 1 from public.find_profile_by_handle(left(v_handle, 4))) then
    raise exception 'ÉCHEC : un identifiant partiel trouve quelqu''un';
  end if;
  if public.send_friend_request(v_c) <> 'pending' then raise exception 'ÉCHEC : demande d''ami'; end if;
  if public.send_friend_request(v_c) <> 'pending' then raise exception 'ÉCHEC : demande en double'; end if;
end $$;

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}';
do $$
declare v_group uuid;
begin
  if not exists (select 1 from public.list_my_friends() l
                 where l.user_id = 'aaaaaaaa-0000-4000-8000-000000000001' and l.status = 'incoming') then
    raise exception 'ÉCHEC : demande reçue';
  end if;
  perform public.respond_friend_request('aaaaaaaa-0000-4000-8000-000000000001', true);
  -- C n'est dans aucune classe de A : il ne voit rien de leur activité.
  if exists (select 1 from public.list_class_activity()) then
    raise exception 'ÉCHEC : activité d''une classe dont on n''est pas membre';
  end if;
  -- C lance un focus dans sa propre classe, visible par ses amis.
  update public.profiles set focus_visibility = 'contacts' where id = (select auth.uid());
  v_group := public.create_group('Classe de Chloé', null, 'Lycée Chloé', 'Villec');
  perform public.focus_start(v_group);
end $$;

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare v_c uuid := 'aaaaaaaa-0000-4000-8000-000000000003';
begin
  if not exists (select 1 from public.profiles where id = v_c) then
    raise exception 'ÉCHEC : profil d''un ami illisible';
  end if;
  if (select l.status from public.list_my_friends() l where l.user_id = v_c) <> 'friend' then
    raise exception 'ÉCHEC : amitié acceptée';
  end if;
  if not exists (select 1 from public.list_people_in_focus() l
                 where l.user_id = v_c and l.is_friend and l.group_name is null) then
    raise exception 'ÉCHEC : focus d''un ami (sans le nom de sa classe)';
  end if;
  if not exists (select 1 from public.list_class_activity() a where a.kind = 'note') then
    raise exception 'ÉCHEC : fil de la classe';
  end if;
  if exists (select a.session_id from public.list_class_activity() a where a.kind = 'course'
             group by a.session_id having count(*) > 1) then
    raise exception 'ÉCHEC : plusieurs « cours prêt » pour une même séance dans le fil';
  end if;
  if exists (select 1 from public.list_class_activity() a
             where a.title = 'Ma fiche secrète' and a.actor_id is not null) then
    raise exception 'ÉCHEC : auteur d''une fiche anonyme dans le fil';
  end if;
  -- Le fil ne montre pas ce que j'ai fait moi-même.
  if exists (select 1 from public.list_class_activity() a where a.actor_id = (select auth.uid())) then
    raise exception 'ÉCHEC : mes propres fiches ou questions dans mon fil';
  end if;
end $$;

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$ begin
  -- Ma fiche anonyme non plus : je sais que je l'ai écrite.
  if exists (select 1 from public.list_class_activity() a where a.title = 'Ma fiche secrète') then
    raise exception 'ÉCHEC : ma propre fiche anonyme dans mon fil';
  end if;
  if exists (select 1 from public.list_people_in_focus() l where l.user_id = 'aaaaaaaa-0000-4000-8000-000000000003') then
    raise exception 'ÉCHEC : focus visible par quelqu''un qui n''est ni ami ni de la classe';
  end if;
end $$;

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}';
do $$ begin
  perform public.block_user('aaaaaaaa-0000-4000-8000-000000000001');
end $$;

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare v_c uuid := 'aaaaaaaa-0000-4000-8000-000000000003';
begin
  if exists (select 1 from public.profiles where id = v_c)
     or exists (select 1 from public.find_profile_by_handle(current_setting('verif.c_handle')))
     or exists (select 1 from public.list_people_in_focus() l where l.user_id = v_c) then
    raise exception 'ÉCHEC : un élève bloqué reste visible';
  end if;
  begin
    perform public.send_friend_request(v_c);
    raise exception 'ÉCHEC : redemander en ami après un blocage';
  exception when no_data_found then null;
  end;
end $$;

-- ---------------------------------------------------------------- rôle admin
discard plans;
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

-- Fusion de séances : les modules suivent (B est désormais admin).
discard plans;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$ begin
  perform public.merge_sessions(current_setting('verif.merge_source')::uuid, current_setting('verif.session')::uuid);
end $$;
reset role;
do $$ begin
  if (select session_id from public.ai_threads where id = current_setting('verif.merge_thread')::uuid)
       <> current_setting('verif.session')::uuid
     or exists (select 1 from public.ai_messages m join public.ai_threads t on t.id = m.thread_id
                where m.session_id <> t.session_id) then
    raise exception 'ÉCHEC : les modules ne suivent pas la fusion de séances';
  end if;
end $$;

-- ---------------------------------------------------------------- commentaires et Activité
-- D : membre de la classe, sans être admin (A et B le sont désormais).
reset role;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token)
values ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'd@verif.vba.test', '', '{"first_name":"Dina"}', now(), now(), '', '', '', '');
insert into public.group_members (group_id, user_id, role)
values (current_setting('verif.group')::uuid, 'aaaaaaaa-0000-4000-8000-000000000004', 'member');
do $$ begin
  if not exists (select 1 from public.notes where id = 'cccccccc-0000-4000-8000-000000000001' and anonymous) then
    raise exception 'ÉCHEC (test) : la fiche anonyme de B a disparu';
  end if;
end $$;

-- D commente la fiche anonyme de B.
discard plans;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","role":"authenticated"}';
do $$ begin
  begin
    perform 1 from public.note_comments;
    raise exception 'ÉCHEC : lecture directe des commentaires';
  exception when insufficient_privilege then null;
  end;
  perform set_config('verif.c1',
    public.add_note_comment('cccccccc-0000-4000-8000-000000000001', '  La page 2, c''est l''exercice corrigé ?  ')::text, true);
end $$;

-- B (auteur anonyme) répond : prévenu = D (réponse), personne d'autre.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare v_row record;
begin
  if public.count_unread_activity() <> 1
     or (select kind from public.list_my_activity() limit 1) <> 'note_comment' then
    raise exception 'ÉCHEC : l''auteur de la fiche n''est pas prévenu d''un commentaire';
  end if;
  perform set_config('verif.r1',
    public.add_note_comment('cccccccc-0000-4000-8000-000000000001', 'Oui, toute la fin.', current_setting('verif.c1')::uuid)::text, true);
  select * into v_row from public.list_note_comments('cccccccc-0000-4000-8000-000000000001') l
  where l.id = current_setting('verif.r1')::uuid;
  if v_row.author_name is not null or v_row.author_avatar is not null or not v_row.author_anonymous
     or not v_row.is_note_author or v_row.parent_id <> current_setting('verif.c1')::uuid then
    raise exception 'ÉCHEC : réponse de l''auteur anonyme (prénom visible ou fil faux)';
  end if;
end $$;

-- D : ne voit pas qui est l'auteur ; est prévenu sans son prénom ; répond à la réponse.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","role":"authenticated"}';
do $$
declare
  v_row record;
  v_r2 uuid;
  v_i integer;
begin
  select * into v_row from public.list_note_comments('cccccccc-0000-4000-8000-000000000001') l
  where l.id = current_setting('verif.r1')::uuid;
  if v_row.author_name is not null or not v_row.author_anonymous or v_row.can_delete then
    raise exception 'ÉCHEC : D voit le prénom de l''auteur anonyme ou peut supprimer sa réponse';
  end if;
  select * into v_row from public.list_note_comments('cccccccc-0000-4000-8000-000000000001') l
  where l.id = current_setting('verif.c1')::uuid;
  if v_row.body <> 'La page 2, c''est l''exercice corrigé ?' or v_row.author_name <> 'Dina' or not v_row.is_mine then
    raise exception 'ÉCHEC : commentaire de D (texte nettoyé, prénom, « à moi »)';
  end if;
  select * into v_row from public.list_my_activity() limit 1;
  if v_row.kind <> 'comment_reply' or v_row.actor_name is not null or not v_row.actor_anonymous
     or public.count_unread_activity() <> 1 then
    raise exception 'ÉCHEC : Activité de D (réponse, auteur anonyme)';
  end if;
  perform public.mark_activity_read();
  if public.count_unread_activity() <> 0 then raise exception 'ÉCHEC : Activité marquée lue'; end if;
  -- Répondre à son propre commentaire ne prévient pas soi-même.
  perform public.add_note_comment('cccccccc-0000-4000-8000-000000000001', 'Je précise.', current_setting('verif.c1')::uuid);
  if public.count_unread_activity() <> 0 then raise exception 'ÉCHEC : prévenu de sa propre réponse'; end if;

  -- Répondre à une réponse reste au premier niveau, avec la mention de l'auteur (anonyme).
  v_r2 := public.add_note_comment('cccccccc-0000-4000-8000-000000000001', 'Merci !', current_setting('verif.r1')::uuid);
  select * into v_row from public.list_note_comments('cccccccc-0000-4000-8000-000000000001') l where l.id = v_r2;
  if v_row.parent_id <> current_setting('verif.c1')::uuid or v_row.reply_to_name is not null or not v_row.reply_to_anonymous then
    raise exception 'ÉCHEC : réponse à une réponse (niveau ou mention)';
  end if;

  begin
    perform public.delete_note_comment(current_setting('verif.r1')::uuid);
    raise exception 'ÉCHEC : D supprime la réponse d''un autre';
  exception when no_data_found then null;
  end;

  -- Débit : 10 commentaires par minute au plus (D en a déjà 3).
  for v_i in 1..7 loop
    perform public.add_note_comment('cccccccc-0000-4000-8000-000000000001', 'Spam ' || v_i);
  end loop;
  begin
    perform public.add_note_comment('cccccccc-0000-4000-8000-000000000001', 'Un de trop');
    raise exception 'ÉCHEC : limite de débit des commentaires';
  exception when program_limit_exceeded then null;
  end;
end $$;

-- B : une seule alerte pour la réponse de D (B est à la fois auteur de la fiche et du commentaire visé).
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$ begin
  if (select count(*) from public.list_my_activity() a where a.excerpt = 'Merci !') <> 1 then
    raise exception 'ÉCHEC : alerte en double pour une même réponse';
  end if;
  if (select l.comment_count from public.list_group_notes(current_setting('verif.group')::uuid) l
      where l.id = 'cccccccc-0000-4000-8000-000000000001') <> 11 then
    raise exception 'ÉCHEC : nombre de commentaires d''une fiche';
  end if;
end $$;

-- C (hors de la classe) : rien.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}';
do $$ begin
  if exists (select 1 from public.list_note_comments('cccccccc-0000-4000-8000-000000000001')) then
    raise exception 'ÉCHEC : un non-membre lit les commentaires';
  end if;
  begin
    perform public.add_note_comment('cccccccc-0000-4000-8000-000000000001', 'Intrus');
    raise exception 'ÉCHEC : un non-membre commente';
  exception when no_data_found then null;
  end;
  begin
    perform public.delete_note_comment(current_setting('verif.c1')::uuid);
    raise exception 'ÉCHEC : un non-membre supprime un commentaire';
  exception when no_data_found then null;
  end;
end $$;

-- A (redevenu admin ; ni auteur de la fiche ni du commentaire) supprime le fil de D :
-- ses réponses partent avec.
reset role;
update public.group_members set role = 'admin'
where group_id = current_setting('verif.group')::uuid and user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
discard plans;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$ begin
  perform public.delete_note_comment(current_setting('verif.c1')::uuid);
  if exists (select 1 from public.list_note_comments('cccccccc-0000-4000-8000-000000000001') l
             where l.id = current_setting('verif.r1')::uuid) then
    raise exception 'ÉCHEC : les réponses d''un commentaire supprimé restent';
  end if;
end $$;

-- ---------------------------------------------------------------- matières avec groupe et chat
-- A (admin) crée « Anglais » groupes A et B : même nom, groupes différents.
discard plans;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare v_a uuid; v_b uuid;
begin
  insert into public.channels (group_id, name, section, position, created_by)
  values (current_setting('verif.group')::uuid, 'Anglais', 'A', 10, (select auth.uid())) returning id into v_a;
  insert into public.channels (group_id, name, section, position, created_by)
  values (current_setting('verif.group')::uuid, 'Anglais', 'B', 11, (select auth.uid())) returning id into v_b;
  if (select display_name from public.channels where id = v_a) <> 'Anglais · Groupe A' then
    raise exception 'ÉCHEC : nom affiché d''une matière avec groupe';
  end if;
  begin
    insert into public.channels (group_id, name, section, position, created_by)
    values (current_setting('verif.group')::uuid, 'Anglais', 'A', 12, (select auth.uid()));
    raise exception 'ÉCHEC : deux fois la même matière et le même groupe';
  exception when unique_violation then null;
  end;
  begin
    insert into public.channels (group_id, name, section, position, created_by)
    values (current_setting('verif.group')::uuid, 'Espagnol', 'a', 13, (select auth.uid()));
    raise exception 'ÉCHEC : groupe hors de A à Z accepté';
  exception when check_violation then null;
  end;
  perform set_config('verif.chat', v_a::text, true);
end $$;

-- D (membre) lit sans avoir rejoint, ne peut pas écrire ; rejoint, écrit.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","role":"authenticated"}';
do $$
declare v_chat uuid := current_setting('verif.chat')::uuid; v_i integer;
begin
  begin
    perform 1 from public.channel_messages;
    raise exception 'ÉCHEC : lecture directe des messages';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.send_channel_message(v_chat, 'Bonjour');
    raise exception 'ÉCHEC : écrire sans avoir rejoint le chat';
  exception when insufficient_privilege then null;
  end;
  perform public.join_channel_chat(v_chat);
  perform public.join_channel_chat(v_chat); -- deux fois : sans effet
  perform set_config('verif.msg_d', public.send_channel_message(v_chat, '  Quelqu''un a l''exo 3 ?  ')::text, true);
  if (select body from public.list_channel_messages(v_chat) limit 1) <> 'Quelqu''un a l''exo 3 ?'
     or (select unread_messages from public.list_channel_status(current_setting('verif.group')::uuid) s where s.channel_id = v_chat) <> 0 then
    raise exception 'ÉCHEC : message de D (texte, ou son propre message compté non lu)';
  end if;
  -- Débit : 20 messages par minute (D en a 1).
  for v_i in 1..19 loop perform public.send_channel_message(v_chat, 'm' || v_i); end loop;
  begin
    perform public.send_channel_message(v_chat, 'Un de trop');
    raise exception 'ÉCHEC : limite de débit du chat';
  exception when program_limit_exceeded then null;
  end;
end $$;

-- B (admin, pas encore dans le chat) : lit tout, aucune pastille ; rejoint ; pastilles.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare v_chat uuid := current_setting('verif.chat')::uuid; v_group uuid := current_setting('verif.group')::uuid; v_row record;
begin
  select * into v_row from public.list_channel_status(v_group) s where s.channel_id = v_chat;
  if v_row.joined or v_row.has_new or v_row.unread_messages <> 0 or v_row.chat_members <> 1 then
    raise exception 'ÉCHEC : état du chat pour qui ne l''a pas rejoint';
  end if;
  if (select count(*) from public.list_channel_messages(v_chat, null, 100)) <> 20
     or not (select can_delete from public.list_channel_messages(v_chat) l where l.id = current_setting('verif.msg_d')::uuid) then
    raise exception 'ÉCHEC : lecture du chat sans l''avoir rejoint, ou droit de suppression admin';
  end if;
  perform public.join_channel_chat(v_chat);
end $$;

-- Un nouveau message de D, écrit plus tard : B a une pastille et un message non lu.
reset role;
insert into public.channel_messages (channel_id, group_id, author_id, body, created_at)
values (current_setting('verif.chat')::uuid, current_setting('verif.group')::uuid,
  'aaaaaaaa-0000-4000-8000-000000000004', 'Plus tard', now() + interval '1 minute');
discard plans;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare v_chat uuid := current_setting('verif.chat')::uuid; v_group uuid := current_setting('verif.group')::uuid; v_row record;
begin
  select * into v_row from public.list_channel_status(v_group) s where s.channel_id = v_chat;
  if not v_row.joined or not v_row.has_new or v_row.unread_messages <> 1 then
    raise exception 'ÉCHEC : pastille et message non lu après un nouveau message';
  end if;
  perform public.set_channel_chat_muted(v_chat, true);
  select * into v_row from public.list_channel_status(v_group) s where s.channel_id = v_chat;
  if v_row.has_new or not v_row.muted then raise exception 'ÉCHEC : couper les pastilles'; end if;
  perform public.set_channel_chat_muted(v_chat, false);
  -- mark_channel_seen pose « maintenant » : le message daté d'une minute plus tard reste neuf.
end $$;

-- C (hors de la classe) : rien, et pas d'accès au canal temps réel du chat.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}';
set local realtime.topic = 'chat:00000000-0000-0000-0000-000000000000';
do $$
declare v_chat uuid := current_setting('verif.chat')::uuid;
begin
  if exists (select 1 from public.list_channel_messages(v_chat)) then
    raise exception 'ÉCHEC : un non-membre lit le chat';
  end if;
  begin
    perform public.join_channel_chat(v_chat);
    raise exception 'ÉCHEC : un non-membre rejoint le chat';
  exception when no_data_found then null;
  end;
  begin
    perform public.send_channel_message(v_chat, 'Intrus');
    raise exception 'ÉCHEC : un non-membre écrit dans le chat';
  exception when no_data_found then null;
  end;
  perform set_config('realtime.topic', 'chat:' || v_chat::text, true);
  if exists (select 1 from realtime.messages) then
    raise exception 'ÉCHEC : un non-membre reçoit le canal temps réel du chat';
  end if;
end $$;

-- D : reçoit le canal temps réel du chat ; quitte le chat.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","role":"authenticated"}';
do $$
declare v_chat uuid := current_setting('verif.chat')::uuid; v_other uuid;
begin
  perform set_config('realtime.topic', 'chat:' || v_chat::text, true);
  if not exists (select 1 from realtime.messages) then
    raise exception 'ÉCHEC : la base n''annonce pas les messages sur le canal du chat';
  end if;
  perform public.leave_channel_chat(v_chat);
  if exists (select 1 from public.list_channel_status(current_setting('verif.group')::uuid) s where s.channel_id = v_chat and s.joined) then
    raise exception 'ÉCHEC : quitter le chat';
  end if;
end $$;

-- B (admin) supprime un message de D.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$ begin
  perform public.delete_channel_message(current_setting('verif.msg_d')::uuid);
  if exists (select 1 from public.list_channel_messages(current_setting('verif.chat')::uuid, null, 100) l
             where l.id = current_setting('verif.msg_d')::uuid) then
    raise exception 'ÉCHEC : suppression d''un message par un admin';
  end if;
end $$;

-- ---------------------------------------------------------------- Flows (gamification)
reset role;
do $$ begin
  -- Paliers : 100, 250, 450… ; ceux de la classe grandissent avec le nombre d'élèves (3 au moins).
  if private.level_of(0) <> 1 or private.level_of(99) <> 1 or private.level_of(100) <> 2
     or private.level_of(250) <> 3 or private.level_of(449) <> 3 then
    raise exception 'ÉCHEC : niveaux personnels';
  end if;
  if private.class_threshold(1, 1) <> private.class_threshold(1, 3)
     or private.class_threshold(1, 10) <> private.level_threshold(1) * 5 then
    raise exception 'ÉCHEC : paliers de classe selon le nombre d''élèves';
  end if;
  if cardinality(private.daily_quest_keys(date '2026-03-02')) <> 3
     or private.daily_quest_keys(date '2026-03-02') = private.daily_quest_keys(date '2026-03-03') then
    raise exception 'ÉCHEC : rotation des quêtes du jour';
  end if;
end $$;

-- Série de D sur des dates fixes : actif le 8 et le 9 janvier 2025, rien le 10.
insert into public.focus_sessions (user_id, group_id, started_at, last_heartbeat_at, ended_at, validated_seconds)
values
  ('aaaaaaaa-0000-4000-8000-000000000004', current_setting('verif.group')::uuid,
   '2025-01-08 10:00+01', '2025-01-08 10:20+01', '2025-01-08 10:20+01', 700),
  ('aaaaaaaa-0000-4000-8000-000000000004', current_setting('verif.group')::uuid,
   '2025-01-09 10:00+01', '2025-01-09 10:20+01', '2025-01-09 10:20+01', 650),
  -- 5 min seulement le 11 : ne compte pas comme jour de travail.
  ('aaaaaaaa-0000-4000-8000-000000000004', current_setting('verif.group')::uuid,
   '2025-01-11 10:00+01', '2025-01-11 10:05+01', '2025-01-11 10:05+01', 300);
insert into public.flow_state (user_id, freezes) values ('aaaaaaaa-0000-4000-8000-000000000004', 1)
on conflict (user_id) do update set freezes = 1;
do $$
declare v_d uuid := 'aaaaaaaa-0000-4000-8000-000000000004';
begin
  if private.current_streak(v_d, date '2025-01-10') <> 2 then
    raise exception 'ÉCHEC : série (aujourd''hui pas encore actif = série d''hier)';
  end if;
  if private.current_streak(v_d, date '2025-01-11') <> 0 then
    raise exception 'ÉCHEC : série cassée par un jour manqué sans gel';
  end if;
  -- Le gel couvre le 10 (un jour manqué, un gel en réserve).
  perform private.apply_streak_freezes(v_d, date '2025-01-11');
  if private.current_streak(v_d, date '2025-01-11') <> 2
     or (select freezes from public.flow_state where user_id = v_d) <> 0 then
    raise exception 'ÉCHEC : gel de série appliqué';
  end if;
  -- Plus de gel : un nouveau trou casse la série.
  perform private.apply_streak_freezes(v_d, date '2025-01-13');
  if private.current_streak(v_d, date '2025-01-13') <> 0 then
    raise exception 'ÉCHEC : série sans gel restant';
  end if;
  if private.best_streak(v_d, date '2025-01-13') <> 2 then
    raise exception 'ÉCHEC : meilleure série';
  end if;
end $$;

-- D a travaillé 50 min aujourd'hui : les quêtes de focus du jour sont faites.
insert into public.focus_sessions (user_id, group_id, started_at, last_heartbeat_at, ended_at, validated_seconds)
values ('aaaaaaaa-0000-4000-8000-000000000004', current_setting('verif.group')::uuid,
  now() - interval '1 minute', now(), now(), 3000);
-- Une matière à moi, des commentaires de B : pour « Ça m'a aidé ».
discard plans;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
do $$ begin
  perform set_config('verif.h1', public.add_note_comment('cccccccc-0000-4000-8000-000000000001', 'Réponse 1')::text, true);
  perform set_config('verif.h2', public.add_note_comment('cccccccc-0000-4000-8000-000000000001', 'Réponse 2')::text, true);
  perform set_config('verif.h3', public.add_note_comment('cccccccc-0000-4000-8000-000000000001', 'Réponse 3')::text, true);
  begin
    perform public.mark_comment_helpful(current_setting('verif.h1')::uuid);
    raise exception 'ÉCHEC : « ça m''a aidé » sur son propre commentaire';
  exception when invalid_parameter_value then null;
  end;
end $$;

set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","role":"authenticated"}';
do $$
declare
  v_key text;
  v_row record;
begin
  -- Progression, niveau, semaine.
  select * into v_row from public.my_progress();
  if v_row.level < 1 or v_row.level_next <= v_row.level_start or not v_row.today_active then
    raise exception 'ÉCHEC : ma progression (niveau, jour actif)';
  end if;
  if (select count(*) from public.my_week()) <> 7 then raise exception 'ÉCHEC : ma semaine'; end if;

  -- Quête de focus du jour : faite, réclamée une seule fois ; une quête non faite est refusée.
  select q.quest_key into v_key from public.my_daily_quests() q where q.quest_key like 'focus%';
  select * into v_row from public.claim_daily_quest(v_key);
  if v_row.kind not in ('item', 'freeze', 'xp') or v_row.xp_gained < 10 then
    raise exception 'ÉCHEC : mot plié d''une quête';
  end if;
  if not (select q.claimed from public.my_daily_quests() q where q.quest_key = v_key) then
    raise exception 'ÉCHEC : quête marquée réclamée';
  end if;
  begin
    perform public.claim_daily_quest(v_key);
    raise exception 'ÉCHEC : quête réclamée deux fois';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.claim_daily_quest('pas_une_quete');
    raise exception 'ÉCHEC : quête inconnue';
  exception when no_data_found then null;
  end;
  -- Une quête non faite (merci) ne se réclame pas.
  if exists (select 1 from public.my_daily_quests() q where q.quest_key = 'thanks2' and q.progress < q.target) then
    begin
      perform public.claim_daily_quest('thanks2');
      raise exception 'ÉCHEC : quête non faite réclamée';
    exception when invalid_parameter_value then null;
    end;
  end if;

  -- Porter un objet : refusé sans l'avoir ; écriture directe interdite.
  begin
    perform public.equip_item('frame', 'frame_or');
    raise exception 'ÉCHEC : porter un cadre non obtenu';
  exception when no_data_found then null;
  end;
  begin
    update public.profiles set frame_item = 'frame_or' where id = (select auth.uid());
    raise exception 'ÉCHEC : écrire son cadre sans passer par equip_item';
  exception when insufficient_privilege then null;
  end;
  perform public.equip_item('flame', 'flame_classic');
  if (select flame_item from public.my_progress()) <> 'flame_classic' then
    raise exception 'ÉCHEC : porter la flamme classique';
  end if;

  -- « Ça m'a aidé » : 3 réponses de B, mais 2 au plus rapportent (même paire, même jour).
  perform public.mark_comment_helpful(current_setting('verif.h1')::uuid);
  perform public.mark_comment_helpful(current_setting('verif.h1')::uuid); -- deux fois : sans effet
  perform public.mark_comment_helpful(current_setting('verif.h2')::uuid);
  perform public.mark_comment_helpful(current_setting('verif.h3')::uuid);
  if not (select l.helped_me from public.list_note_comments('cccccccc-0000-4000-8000-000000000001') l
          where l.id = current_setting('verif.h1')::uuid) then
    raise exception 'ÉCHEC : « ça m''a aidé » visible pour qui a appuyé';
  end if;

  -- Classe : progression, quête de la semaine.
  select * into v_row from public.class_progress(current_setting('verif.group')::uuid);
  if v_row.level < 1 or v_row.quest_target < 5 * 3600 then
    raise exception 'ÉCHEC : progression de la classe';
  end if;
  -- (Les tests du focus plus haut ont peut-être déjà rempli la quête de la semaine.)
  if v_row.quest_progress < v_row.quest_target then
    begin
      perform public.claim_class_quest(current_setting('verif.group')::uuid);
      raise exception 'ÉCHEC : quête de classe non faite réclamée';
    exception when invalid_parameter_value then null;
    end;
  end if;
  if exists (select 1 from public.class_rewards(current_setting('verif.group')::uuid) r
             where r.unlocked <> (r.class_level <= v_row.level))
     or (select count(*) from public.class_rewards(current_setting('verif.group')::uuid)) = 0 then
    raise exception 'ÉCHEC : récompenses de classe débloquées selon son niveau';
  end if;
end $$;

-- B : XP de « ça m'a aidé » plafonnée, Activité reçue ; A ne voit pas qui a appuyé.
reset role;
do $$ begin
  if (select count(*) from public.points_ledger
      where user_id = 'aaaaaaaa-0000-4000-8000-000000000002' and reason = 'helpful_received') <> 2 then
    raise exception 'ÉCHEC : plafond de « ça m''a aidé » entre deux élèves';
  end if;
  if (select count(*) from public.activity
      where recipient_id = 'aaaaaaaa-0000-4000-8000-000000000002' and kind = 'comment_helpful') <> 3 then
    raise exception 'ÉCHEC : Activité « ta réponse a aidé »';
  end if;
  if (select count(*) from public.points_ledger where reason = 'quest' and group_id is not null) > 0 then
    raise exception 'ÉCHEC : une quête du jour rattachée à une classe';
  end if;
end $$;
discard plans;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$ begin
  if (select l.helped_me from public.list_note_comments('cccccccc-0000-4000-8000-000000000001') l
      where l.id = current_setting('verif.h1')::uuid) then
    raise exception 'ÉCHEC : « ça m''a aidé » de D visible par A';
  end if;
end $$;

-- Quête de classe atteinte (focus ajouté en base) : réclamée une fois par élève.
reset role;
insert into public.focus_sessions (user_id, group_id, started_at, last_heartbeat_at, ended_at, validated_seconds)
values ('aaaaaaaa-0000-4000-8000-000000000001', current_setting('verif.group')::uuid,
  now() - interval '2 minutes', now(), now(), 40000);
discard plans;
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","role":"authenticated"}';
do $$
declare v_row record;
begin
  select * into v_row from public.claim_class_quest(current_setting('verif.group')::uuid);
  if v_row.xp_gained < 25 then raise exception 'ÉCHEC : récompense de la quête de classe'; end if;
  begin
    perform public.claim_class_quest(current_setting('verif.group')::uuid);
    raise exception 'ÉCHEC : quête de classe réclamée deux fois';
  exception when invalid_parameter_value then null;
  end;
end $$;

-- C (hors de la classe) : rien de la classe.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}';
do $$ begin
  if exists (select 1 from public.class_progress(current_setting('verif.group')::uuid))
     or exists (select 1 from public.class_streaks(current_setting('verif.group')::uuid))
     or exists (select 1 from public.class_rewards(current_setting('verif.group')::uuid)) then
    raise exception 'ÉCHEC : un non-membre voit les Flows de la classe';
  end if;
  begin
    perform public.claim_class_quest(current_setting('verif.group')::uuid);
    raise exception 'ÉCHEC : un non-membre réclame la quête de classe';
  exception when no_data_found then null;
  end;
  begin
    perform public.mark_comment_helpful(current_setting('verif.h2')::uuid);
    raise exception 'ÉCHEC : un non-membre « ça m''a aidé »';
  exception when no_data_found then null;
  end;
end $$;

-- ------------------------------------------------------------------ qui est connecté
-- B ouvre l'app (réglage « classe ») : A, de sa classe, le voit ; C, sans classe
-- commune et pas son ami, ne le voit pas ; personne n'écrit la table directement.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
update public.profiles set focus_visibility = 'class' where id = (select auth.uid());
select public.touch_presence();
do $$ begin
  begin
    insert into public.presence (user_id) values ('aaaaaaaa-0000-4000-8000-000000000001');
    raise exception 'ÉCHEC : écrire la présence d''un autre';
  exception when insufficient_privilege then null;
  end;
  if exists (select 1 from public.list_people_online() where user_id = (select auth.uid())) then
    raise exception 'ÉCHEC : je me vois dans « connectés »';
  end if;
end $$;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$ begin
  if not exists (
    select 1 from public.list_people_online()
    where user_id = 'aaaaaaaa-0000-4000-8000-000000000002'
  ) then
    raise exception 'ÉCHEC : un camarade connecté invisible';
  end if;
  begin
    perform 1 from public.presence;
    raise exception 'ÉCHEC : lire la table de présence directement';
  exception when insufficient_privilege then null;
  end;
end $$;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}';
do $$ begin
  if not private.is_friend('aaaaaaaa-0000-4000-8000-000000000002') and exists (
    select 1 from public.list_people_online()
    where user_id = 'aaaaaaaa-0000-4000-8000-000000000002'
  ) then
    raise exception 'ÉCHEC : un inconnu voit qui est connecté';
  end if;
end $$;
-- B choisit « personne » : A ne le voit plus.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
update public.profiles set focus_visibility = 'nobody' where id = (select auth.uid());
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$ begin
  if exists (
    select 1 from public.list_people_online()
    where user_id = 'aaaaaaaa-0000-4000-8000-000000000002'
  ) then
    raise exception 'ÉCHEC : « personne » ne cache pas la connexion';
  end if;
end $$;

-- Thème de couleurs : chacun change le sien, une valeur inconnue est refusée, le
-- thème d'un autre est hors d'atteinte.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare v_rows integer;
begin
  if (select color_theme from public.profiles where id = (select auth.uid())) <> 'lagon' then
    raise exception 'ÉCHEC : le thème par défaut n''est pas « lagon »';
  end if;
  update public.profiles set color_theme = 'rose' where id = (select auth.uid());
  if (select color_theme from public.profiles where id = (select auth.uid())) <> 'rose' then
    raise exception 'ÉCHEC : un élève ne peut pas changer son thème';
  end if;
  begin
    update public.profiles set color_theme = 'bleu' where id = (select auth.uid());
    raise exception 'ÉCHEC : thème inconnu accepté';
  exception when check_violation then null;
  end;
  update public.profiles set color_theme = 'graphite'
  where id = 'aaaaaaaa-0000-4000-8000-000000000002';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then raise exception 'ÉCHEC : un élève change le thème d''un autre'; end if;
end $$;

-- Mode d'affichage (Auto / Clair / Sombre) : même règle que le thème.
do $$
declare v_rows integer;
begin
  if (select color_mode from public.profiles where id = (select auth.uid())) <> 'auto' then
    raise exception 'ÉCHEC : le mode par défaut n''est pas « auto »';
  end if;
  update public.profiles set color_mode = 'dark' where id = (select auth.uid());
  if (select color_mode from public.profiles where id = (select auth.uid())) <> 'dark' then
    raise exception 'ÉCHEC : un élève ne peut pas changer son mode';
  end if;
  begin
    update public.profiles set color_mode = 'nuit' where id = (select auth.uid());
    raise exception 'ÉCHEC : mode inconnu accepté';
  exception when check_violation then null;
  end;
  update public.profiles set color_mode = 'light'
  where id = 'aaaaaaaa-0000-4000-8000-000000000002';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then raise exception 'ÉCHEC : un élève change le mode d''un autre'; end if;
end $$;

-- Réactions (emojis de la mascotte) : une par élève et par élément, modifiable ;
-- un non-membre ne lit ni n'écrit rien ; aucune écriture directe dans la table.
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000004","role":"authenticated"}';
do $$
declare
  v_note uuid := 'cccccccc-0000-4000-8000-000000000001';
  v_msg uuid;
  v_n integer;
begin
  select id into v_msg from public.list_channel_messages(current_setting('verif.chat')::uuid) limit 1;
  perform public.set_reaction('note', v_note, 'wow');
  perform public.set_reaction('note', v_note, 'top');
  select count(*) into v_n from public.list_reactions('note', array[v_note]);
  if v_n <> 1 or not exists (
    select 1 from public.list_reactions('note', array[v_note]) where emoji = 'top' and total = 1 and mine
  ) then
    raise exception 'ÉCHEC : changer de réaction ne remplace pas l''ancienne';
  end if;
  perform public.set_reaction('note', v_note, null);
  if exists (select 1 from public.list_reactions('note', array[v_note])) then
    raise exception 'ÉCHEC : retirer sa réaction ne la retire pas';
  end if;
  perform public.set_reaction('comment', current_setting('verif.h1')::uuid, 'adore');
  perform public.set_reaction('message', v_msg, 'merci');
  if not exists (select 1 from public.list_reactions('message', array[v_msg]) where emoji = 'merci') then
    raise exception 'ÉCHEC : réaction sur un message du chat';
  end if;
  begin
    perform public.set_reaction('note', v_note, 'licorne');
    raise exception 'ÉCHEC : emoji inconnu accepté';
  exception when check_violation then null;
  end;
  begin
    insert into public.reactions (group_id, user_id, note_id, emoji)
    values (current_setting('verif.group')::uuid, (select auth.uid()), v_note, 'cool');
    raise exception 'ÉCHEC : écriture directe dans reactions';
  exception when insufficient_privilege then null;
  end;
  perform set_config('verif.msg', v_msg::text, true);
end $$;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000003","role":"authenticated"}';
do $$ begin
  if exists (select 1 from public.list_reactions('comment', array[current_setting('verif.h1')::uuid]))
    or exists (select 1 from public.list_reactions('message', array[current_setting('verif.msg')::uuid])) then
    raise exception 'ÉCHEC : un non-membre lit les réactions';
  end if;
  begin
    perform public.set_reaction('note', 'cccccccc-0000-4000-8000-000000000001', 'wow');
    raise exception 'ÉCHEC : un non-membre réagit';
  exception when no_data_found then null;
  end;
end $$;

reset role;
select 'TOUTES LES VÉRIFICATIONS PASSENT' as resultat;
rollback;
