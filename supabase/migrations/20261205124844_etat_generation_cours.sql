-- =============================================================================
-- VBA — l'écran de séance doit savoir quand la génération du cours a échoué.
--
-- Avant : si l'IA échouait (clé absente, panne), la séance affichait « L'IA
-- fusionne les fiches… une à deux minutes » indéfiniment — un affichage qui ment.
-- session_course_progress renvoie désormais generation_failed : la dernière
-- tentative s'est terminée en erreur et aucune autre ne tourne.
-- =============================================================================

-- course_generation_state n'est lisible par aucun élève : cette fonction ne
-- révèle qu'un booléen, et seulement aux membres de la classe de la séance.
create function private.course_generation_failed(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.course_generation_state st
    join public.sessions s on s.id = st.session_id
    where st.session_id = p_session_id
      and private.is_member(s.group_id)
      and st.last_error is not null
      and (st.lease_until is null or st.lease_until < now())
  )
$$;

revoke all on function private.course_generation_failed(uuid) from public, anon;
grant execute on function private.course_generation_failed(uuid) to authenticated, service_role;

-- Le type de retour change : on remplace la fonction (même règle de seuil).
drop function public.session_course_progress(uuid);

create function public.session_course_progress(p_session_id uuid)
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
    c.v, c.at, t.last_ready,
    private.course_generation_failed(p_session_id)
  from t, c
$$;

revoke all on function public.session_course_progress(uuid) from public, anon;
grant execute on function public.session_course_progress(uuid) to authenticated, service_role;
