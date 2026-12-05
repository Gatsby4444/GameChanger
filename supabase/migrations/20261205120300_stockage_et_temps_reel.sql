-- =============================================================================
-- VBA — stockage des photos / PDF (bucket privé « notes ») et temps réel
-- (Presence du mode focus sur des canaux privés).
-- =============================================================================

-- Bucket privé : lecture par URL signées uniquement. 10 Mo par fichier au plus
-- (les photos sont compressées à ~2 Mo dans le navigateur avant l'envoi).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('notes', 'notes', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Chemin : <group_id>/<session_id>/<note_id>/<page>.<ext>
-- Lire et déposer : membres du groupe. Supprimer : l'auteur du fichier ou l'admin.
create policy notes_files_select on storage.objects for select to authenticated
  using (bucket_id = 'notes' and private.is_member(private.first_segment_uuid(name, '/')));

create policy notes_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'notes' and private.is_member(private.first_segment_uuid(name, '/')));

create policy notes_files_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'notes'
    and (
      owner_id = (select auth.uid())::text
      or private.is_admin(private.first_segment_uuid(name, '/'))
    )
  );

-- Temps réel : canal « focus:<group_id> », réservé aux membres du groupe.
-- Le client ouvre le canal avec { private: true } pour que ces règles s'appliquent.
create policy focus_presence_read on realtime.messages for select to authenticated
  using (
    realtime.messages.extension = 'presence'
    and private.is_member(private.first_segment_uuid(replace((select realtime.topic()), 'focus:', ''), '/'))
    and (select realtime.topic()) like 'focus:%'
  );

create policy focus_presence_write on realtime.messages for insert to authenticated
  with check (
    realtime.messages.extension = 'presence'
    and private.is_member(private.first_segment_uuid(replace((select realtime.topic()), 'focus:', ''), '/'))
    and (select realtime.topic()) like 'focus:%'
  );
