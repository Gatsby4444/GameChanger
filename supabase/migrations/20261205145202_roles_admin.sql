-- =============================================================================
-- Rôle admin d'une classe (demande de Jay, 2026-12-05).
-- Le créateur est admin ; un admin peut nommer d'autres admins, renommer la
-- classe, gérer salons, séances et fiches. Règle tenue ici pour tous les chemins :
-- une classe garde TOUJOURS au moins un admin.
-- =============================================================================

-- Renommer la classe : admin seulement, et seulement la colonne « name ».
grant update (name) on public.groups to authenticated;
create policy groups_update_admin on public.groups for update to authenticated
  using (private.is_admin(id))
  with check (private.is_admin(id));

-- Au moins un admin : on ne peut ni retirer ni faire partir le dernier admin.
-- (La suppression de la classe entière ou du compte de l'élève reste possible :
-- dans ces cas le parent a déjà disparu quand cette vérification s'exécute.)
create function private.keep_one_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group uuid := old.group_id;
begin
  if old.role <> 'admin' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'UPDATE' and new.role = 'admin' then
    return new;
  end if;
  if not exists (select 1 from public.groups where id = v_group)
     or not exists (select 1 from public.profiles where id = old.user_id) then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if not exists (
    select 1 from public.group_members
    where group_id = v_group and role = 'admin' and user_id <> old.user_id
  ) then
    raise exception 'last_admin' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger group_members_keep_admin
  before delete or update of role on public.group_members
  for each row execute function private.keep_one_admin();

-- Nommer ou retirer un admin (admin seulement).
create function public.set_member_role(p_group_id uuid, p_user_id uuid, p_role public.member_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin(p_group_id) then
    raise exception 'not_group_admin' using errcode = '42501';
  end if;
  update public.group_members set role = p_role
  where group_id = p_group_id and user_id = p_user_id;
  if not found then
    raise exception 'not_group_member' using errcode = 'P0002';
  end if;
end;
$$;

-- Fusionner deux séances créées en double pour le même cours (admin) : les
-- fiches et les questions de la séance « source » rejoignent la séance « cible »,
-- puis la source disparaît (ses anciens cours IA aussi : la cible sera régénérée).
create function public.merge_sessions(p_source uuid, p_target uuid)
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
  update public.ai_messages set session_id = p_target where session_id = p_source;
  delete from public.sessions where id = p_source;
end;
$$;

-- Retirer une page d'une fiche photo (auteur ou admin). Renvoie le chemin du
-- fichier retiré (le serveur l'efface ensuite du stockage) ; la fiche est relue.
create function public.remove_note_page(p_note_id uuid, p_page integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note public.notes;
  v_path text;
begin
  select * into v_note from public.notes where id = p_note_id for update;
  if not found or not private.is_member(v_note.group_id) then
    raise exception 'note_not_found' using errcode = 'P0002';
  end if;
  if v_note.author_id <> (select auth.uid()) and not private.is_admin(v_note.group_id) then
    raise exception 'not_group_admin' using errcode = '42501';
  end if;
  if v_note.source = 'text' or cardinality(v_note.storage_paths) < 2
     or p_page < 1 or p_page > cardinality(v_note.storage_paths) then
    raise exception 'invalid_page' using errcode = '22023';
  end if;
  v_path := v_note.storage_paths[p_page];
  update public.notes
  set storage_paths = array_remove(storage_paths, v_path),
      page_count = cardinality(storage_paths) - 1
  where id = p_note_id;
  -- La transcription ne correspond plus : nouvelle lecture.
  update public.note_transcriptions
  set status = 'pending', attempts = 0, started_at = null, updated_at = now()
  where note_id = p_note_id;
  return v_path;
end;
$$;

revoke all on function public.set_member_role(uuid, uuid, public.member_role), public.merge_sessions(uuid, uuid),
  public.remove_note_page(uuid, integer) from public, anon;
grant execute on function public.set_member_role(uuid, uuid, public.member_role), public.merge_sessions(uuid, uuid),
  public.remove_note_page(uuid, integer) to authenticated;
revoke all on function private.keep_one_admin() from public, anon;
