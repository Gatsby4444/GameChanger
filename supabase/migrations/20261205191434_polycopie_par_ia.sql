-- =============================================================================
-- Le « polycopié du prof » est reconnu par l'IA à la lecture de la fiche, et non
-- plus coché par l'élève (décision de Jay, 2026-12-05 : bouton retiré).
--
-- Provenance IA => rangé avec la transcription (note_transcriptions), comme le
-- type de fiche. La colonne notes.is_teacher_doc (saisie de l'élève) disparaît :
-- une seule source pour ce fait. Les règles qui en dépendent ne changent pas :
-- cours dès « polycopié + 1 fiche » (au lieu de 3 fiches), priorité au polycopié.
-- =============================================================================

alter table public.note_transcriptions
  add column is_teacher_doc boolean not null default false;

-- Les fiches déjà déclarées « polycopié » par leur auteur le restent.
update public.note_transcriptions nt
set is_teacher_doc = true
from public.notes n
where n.id = nt.note_id and n.is_teacher_doc;

-- Seul appelant SQL de notes.is_teacher_doc (inventaire du 2026-12-05) : même
-- règle de seuil, lue dans la transcription.
create or replace function public.session_course_progress(p_session_id uuid)
returns table (
  ready_count integer,
  teacher_ready_count integer,
  pending_count integer,
  missing integer,
  latest_version integer,
  latest_generated_at timestamptz,
  latest_ready_at timestamptz,
  generation_failed boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with t as (
    select
      count(*) filter (where nt.status = 'ready')::integer as ready,
      count(*) filter (where nt.status = 'ready' and nt.is_teacher_doc)::integer as teacher_ready,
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
    c.v, c.at, t.last_ready,
    private.course_generation_failed(p_session_id)
  from t, c
$$;

-- Le droit d'insertion de cette colonne disparaît avec elle.
alter table public.notes drop column is_teacher_doc;
