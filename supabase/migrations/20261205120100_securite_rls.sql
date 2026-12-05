-- =============================================================================
-- VBA — droits d'accès : RLS sur toutes les tables + droits par colonne
--
-- Règle (CLAUDE.md) : « une colonne modifiable est une décision ». On retire
-- tous les droits par défaut, puis on n'accorde que ce que l'application écrit
-- réellement. Tout le reste passe par des fonctions serveur qui portent la règle
-- (migration suivante) ou par la clé de service, côté serveur uniquement.
-- =============================================================================

-- 1. On part de zéro : aucun droit pour anon / authenticated.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant usage on schema public to authenticated;

-- 2. RLS activée partout.
alter table public.profiles enable row level security;
alter table public.establishments enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.channels enable row level security;
alter table public.sessions enable row level security;
alter table public.notes enable row level security;
alter table public.note_transcriptions enable row level security;
alter table public.note_thanks enable row level security;
alter table public.ai_courses enable row level security;
alter table public.course_generation_state enable row level security;
alter table public.ai_messages enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.points_ledger enable row level security;

-- -----------------------------------------------------------------------------
-- profiles : je me vois, et je vois les élèves avec qui je partage un groupe.
-- Je ne modifie que mon prénom, mon avatar et ma visibilité de focus.
-- -----------------------------------------------------------------------------
grant select on public.profiles to authenticated;
grant update (first_name, avatar_url, focus_visibility) on public.profiles to authenticated;

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_group(id));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- establishments : lisibles par tout élève connecté (pour la recherche) ;
-- création seulement via create_group().
-- -----------------------------------------------------------------------------
grant select on public.establishments to authenticated;
create policy establishments_select on public.establishments for select to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- groups : visibles par leurs membres seulement. Création, adhésion, nouveau
-- code : via fonctions (create_group, join_group, regenerate_invite).
-- -----------------------------------------------------------------------------
grant select on public.groups to authenticated;
create policy groups_select on public.groups for select to authenticated
  using (private.is_member(id));

-- -----------------------------------------------------------------------------
-- group_members : je vois les membres de mes groupes ; je peux quitter un
-- groupe, un admin peut retirer un membre. Ajout : via join_group().
-- -----------------------------------------------------------------------------
grant select, delete on public.group_members to authenticated;
create policy group_members_select on public.group_members for select to authenticated
  using (private.is_member(group_id));
create policy group_members_delete on public.group_members for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_admin(group_id));

-- -----------------------------------------------------------------------------
-- channels (salons) : tout membre en crée ; l'admin renomme, réordonne, supprime.
-- -----------------------------------------------------------------------------
grant select, delete on public.channels to authenticated;
grant insert (group_id, name, position, created_by) on public.channels to authenticated;
grant update (name, position) on public.channels to authenticated;
create policy channels_select on public.channels for select to authenticated
  using (private.is_member(group_id));
create policy channels_insert on public.channels for insert to authenticated
  with check (private.is_member(group_id) and created_by = (select auth.uid()));
create policy channels_update on public.channels for update to authenticated
  using (private.is_admin(group_id))
  with check (private.is_admin(group_id));
create policy channels_delete on public.channels for delete to authenticated
  using (private.is_admin(group_id));

-- -----------------------------------------------------------------------------
-- sessions (séances) : tout membre en crée ; le créateur ou l'admin la modifie.
-- group_id est posé par déclencheur à partir du salon (non accordé en écriture).
-- -----------------------------------------------------------------------------
grant select, delete on public.sessions to authenticated;
grant insert (channel_id, session_date, title, created_by) on public.sessions to authenticated;
grant update (session_date, title) on public.sessions to authenticated;
create policy sessions_select on public.sessions for select to authenticated
  using (private.is_member(group_id));
create policy sessions_insert on public.sessions for insert to authenticated
  with check (private.is_member(group_id) and created_by = (select auth.uid()));
create policy sessions_update on public.sessions for update to authenticated
  using (created_by = (select auth.uid()) or private.is_admin(group_id))
  with check (private.is_member(group_id));
create policy sessions_delete on public.sessions for delete to authenticated
  using (private.is_admin(group_id));

-- -----------------------------------------------------------------------------
-- notes (fiches) : tout membre dépose ; l'auteur ou l'admin supprime ;
-- personne ne modifie (on supprime et on redépose). group_id : déclencheur.
-- -----------------------------------------------------------------------------
grant select, delete on public.notes to authenticated;
grant insert (id, session_id, author_id, source, is_teacher_doc, storage_paths, page_count, text_content)
  on public.notes to authenticated;
create policy notes_select on public.notes for select to authenticated
  using (private.is_member(group_id));
create policy notes_insert on public.notes for insert to authenticated
  with check (private.is_member(group_id) and author_id = (select auth.uid()));
create policy notes_delete on public.notes for delete to authenticated
  using (author_id = (select auth.uid()) or private.is_admin(group_id));

-- -----------------------------------------------------------------------------
-- Productions de l'IA : lecture par les membres, écriture par le serveur seul.
-- -----------------------------------------------------------------------------
grant select on public.note_transcriptions to authenticated;
create policy note_transcriptions_select on public.note_transcriptions for select to authenticated
  using (private.is_member(group_id));

grant select on public.ai_courses to authenticated;
create policy ai_courses_select on public.ai_courses for select to authenticated
  using (private.is_member(group_id));

-- course_generation_state : aucune politique => inaccessible hors clé de service.

-- ai_messages : privés à leur auteur (et seulement tant qu'il est membre).
grant select on public.ai_messages to authenticated;
create policy ai_messages_select_own on public.ai_messages for select to authenticated
  using (user_id = (select auth.uid()) and private.is_member(group_id));

-- -----------------------------------------------------------------------------
-- note_thanks : un merci par élève et par fiche, jamais sur sa propre fiche
-- (vérifié par déclencheur). On peut retirer son merci.
-- -----------------------------------------------------------------------------
grant select, delete on public.note_thanks to authenticated;
grant insert (note_id, user_id) on public.note_thanks to authenticated;
create policy note_thanks_select on public.note_thanks for select to authenticated
  using (private.is_member(group_id));
create policy note_thanks_insert on public.note_thanks for insert to authenticated
  with check (private.is_member(group_id) and user_id = (select auth.uid()));
create policy note_thanks_delete on public.note_thanks for delete to authenticated
  using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- focus_sessions, points_ledger : je ne lis que les miens ; écriture par
-- fonctions serveur uniquement (focus_start / focus_heartbeat / focus_stop,
-- déclencheurs de points).
-- -----------------------------------------------------------------------------
grant select on public.focus_sessions to authenticated;
create policy focus_sessions_select_own on public.focus_sessions for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.points_ledger to authenticated;
create policy points_ledger_select_own on public.points_ledger for select to authenticated
  using (user_id = (select auth.uid()));

-- 3. Le serveur (clé de service) garde un accès complet : il contourne la RLS.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
