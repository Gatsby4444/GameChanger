-- =============================================================================
-- consume_ai_question : le module devient le DERNIER paramètre, facultatif
-- (absent = nouvelle question, donc nouveau module). Avec un paramètre au milieu,
-- le serveur ne pouvait pas l'omettre ; il aurait fallu forcer un « null » dans le
-- code TypeScript. Même règle, seule la signature change.
-- =============================================================================
drop function public.consume_ai_question(uuid, uuid, uuid, text, integer, boolean, boolean);

create function public.consume_ai_question(
  p_user_id uuid,
  p_session_id uuid,
  p_content text,
  p_daily_limit integer,
  p_shared boolean,
  p_anonymous boolean,
  p_thread_id uuid default null
)
returns table (message_id uuid, thread_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_count integer;
  v_thread uuid := p_thread_id;
  v_message uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 1));
  if v_thread is not null and not exists (
    select 1 from public.ai_threads t
    where t.id = v_thread and t.author_id = p_user_id and t.session_id = p_session_id
  ) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select count(*) into v_count from public.ai_messages m
  where m.user_id = p_user_id and m.role = 'user' and not m.is_copy
    and m.created_at >= private.day_start(now());
  if v_count >= p_daily_limit then
    return;
  end if;
  if v_thread is null then
    insert into public.ai_threads (session_id, author_id, shared, anonymous)
    values (p_session_id, p_user_id, p_shared, p_anonymous)
    returning id into v_thread;
  end if;
  insert into public.ai_messages (thread_id, session_id, user_id, role, content)
  values (v_thread, p_session_id, p_user_id, 'user', p_content)
  returning id into v_message;
  message_id := v_message;
  thread_id := v_thread;
  return next;
end;
$$;

revoke all on function public.consume_ai_question(uuid, uuid, text, integer, boolean, boolean, uuid)
  from public, anon, authenticated;
grant execute on function public.consume_ai_question(uuid, uuid, text, integer, boolean, boolean, uuid)
  to service_role;
