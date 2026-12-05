-- =============================================================================
-- Fiches visibles dans le salon (refonte validée par Jay, 2026-12-05) :
-- - un titre facultatif donné par l'élève (notes.title) ; à défaut, celui que
--   l'IA donne en lisant la fiche (note_transcriptions.title : provenance IA) ;
-- - publier en anonyme (notes.anonymous) : l'auteur n'est lisible par PERSONNE
--   d'autre que lui. Règle énoncée positivement : les élèves n'ont plus le droit
--   de lire la colonne notes.author_id ; ils lisent les fiches par
--   list_group_notes, qui ne renvoie le prénom que d'une fiche non anonyme ;
-- - photos de profil : bucket privé « avatars », lisibles par les élèves qui
--   partagent une classe ; un admin peut retirer la photo d'un membre ;
-- - quota de « Réorganiser avec l'IA » (éditeur de texte).
-- =============================================================================

alter table public.notes
  add column title text check (title is null or char_length(btrim(title)) between 1 and 120),
  add column anonymous boolean not null default false;

alter table public.note_transcriptions
  add column title text check (title is null or char_length(btrim(title)) between 1 and 120);

grant insert (title, anonymous) on public.notes to authenticated;

-- Plus de lecture directe de l'auteur : toutes les colonnes SAUF author_id.
revoke select on public.notes from authenticated;
grant select (id, group_id, session_id, source, storage_paths, page_count, text_content,
  student_context, title, anonymous, created_at)
  on public.notes to authenticated;

-- -----------------------------------------------------------------------------
-- Fiches d'une classe (ou d'une séance), telles que l'élève peut les voir.
-- -----------------------------------------------------------------------------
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
  thanked_by_me boolean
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
    )
  from public.notes n
  left join public.note_transcriptions nt on nt.note_id = n.id
  left join public.profiles p on p.id = n.author_id
  where n.group_id = p_group_id
    and private.is_member(p_group_id)
    and (p_session_id is null or n.session_id = p_session_id)
  order by n.created_at
  limit 2000
$$;

-- -----------------------------------------------------------------------------
-- Photos de profil (bucket privé ; chemin « <id de l'élève>/<fichier> »).
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 524288, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy avatars_select on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (
      private.first_segment_uuid(name, '/') = (select auth.uid())
      or private.shares_group(private.first_segment_uuid(name, '/'))
    )
  );

create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and private.first_segment_uuid(name, '/') = (select auth.uid()));

create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and private.first_segment_uuid(name, '/') = (select auth.uid()));

-- Un admin retire la photo d'un membre de SA classe. Renvoie le chemin du fichier
-- (le serveur l'efface ensuite du stockage), ou null s'il n'y en avait pas.
create function public.remove_member_avatar(p_group_id uuid, p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_path text;
begin
  if not private.is_admin(p_group_id) then
    raise exception 'not_group_admin' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.group_members m where m.group_id = p_group_id and m.user_id = p_user_id
  ) then
    raise exception 'not_group_member' using errcode = 'P0002';
  end if;
  select avatar_url into v_path from public.profiles where id = p_user_id;
  update public.profiles set avatar_url = null where id = p_user_id;
  return v_path;
end;
$$;

-- -----------------------------------------------------------------------------
-- Quota de « Réorganiser avec l'IA ».
-- -----------------------------------------------------------------------------
alter type public.ai_usage_kind add value if not exists 'text_reformat';

revoke all on function
  public.list_group_notes(uuid, uuid),
  public.remove_member_avatar(uuid, uuid)
from public, anon, authenticated;
grant execute on function
  public.list_group_notes(uuid, uuid),
  public.remove_member_avatar(uuid, uuid)
to authenticated;
