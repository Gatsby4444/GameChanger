-- =============================================================================
-- Fil « Du nouveau » : on n'y montre plus ce que l'élève a fait lui-même (ses
-- fiches et ses questions, anonymes comprises) : il le sait déjà. Demande de Jay.
-- Même fonction, même règle d'accès ; seul un filtre sur l'auteur s'ajoute.
-- =============================================================================

create or replace function public.list_class_activity(p_limit integer default 30)
returns table (
  kind text, created_at timestamptz, actor_id uuid, actor_name text, actor_avatar text,
  title text, session_id uuid, session_title text, channel_id uuid, channel_name text,
  group_id uuid, group_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select m.group_id from public.group_members m where m.user_id = (select auth.uid())
  ),
  events as (
    select 'note'::text as kind, n.created_at, n.session_id,
      case when n.anonymous then null else n.author_id end as actor_id,
      coalesce(n.title, nt.title) as title
    from public.notes n
    left join public.note_transcriptions nt on nt.note_id = n.id
    where n.group_id in (select group_id from mine)
      and n.author_id <> (select auth.uid())
    union all
    -- Seulement la DERNIÈRE version du cours de chaque séance : chaque nouvelle
    -- fiche régénère le cours, et le fil se remplissait de « cours prêt ».
    select * from (
      select distinct on (a.session_id) 'course'::text, a.generated_at, a.session_id, null::uuid, null::text
      from public.ai_courses a
      where a.group_id in (select group_id from mine)
      order by a.session_id, a.version desc
    ) latest
    union all
    select 'question', t.created_at, t.session_id,
      case when t.anonymous then null else t.author_id end,
      coalesce(t.title, (
        select left(m.content, 120) from public.ai_messages m
        where m.thread_id = t.id and m.role = 'user' order by m.created_at limit 1
      ))
    from public.ai_threads t
    where t.group_id in (select group_id from mine) and t.shared and t.hidden_at is null
      and t.author_id <> (select auth.uid())
  )
  select e.kind, e.created_at, e.actor_id, p.first_name, p.avatar_url, e.title,
    s.id, s.title, ch.id, ch.name, g.id, g.name
  from events e
  join public.sessions s on s.id = e.session_id
  join public.channels ch on ch.id = s.channel_id
  join public.groups g on g.id = s.group_id
  left join public.profiles p on p.id = e.actor_id
  order by e.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100)
$$;
