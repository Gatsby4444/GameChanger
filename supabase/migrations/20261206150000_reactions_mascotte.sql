-- Réactions avec les emojis de la mascotte (décision de Jay, 2026-12-06) sur les fiches,
-- les commentaires (et réponses) et les messages du chat d'une matière.
-- Règle : UNE réaction par élève et par élément, modifiable (comme Messenger).
-- Aucune XP (sinon on pourrait tricher en réagissant en boucle).
--
-- Les trois cibles obéissent à la même règle de lecture (membres de la classe), d'où
-- une seule table ; chaque ligne vise exactement UNE cible (contrainte), avec une clé
-- étrangère pour que la réaction disparaisse avec son élément.
-- Accès : aucune lecture ni écriture directe ; tout passe par set_reaction et
-- list_reactions, qui vérifient l'appartenance à la classe.

create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  note_id uuid references public.notes (id) on delete cascade,
  comment_id uuid references public.note_comments (id) on delete cascade,
  message_id uuid references public.channel_messages (id) on delete cascade,
  emoji text not null check (emoji in ('wow', 'cool', 'top', 'adore', 'merci')),
  created_at timestamptz not null default now(),
  constraint reactions_one_target check (num_nonnulls(note_id, comment_id, message_id) = 1)
);
create unique index reactions_note_user_idx on public.reactions (note_id, user_id) where note_id is not null;
create unique index reactions_comment_user_idx on public.reactions (comment_id, user_id) where comment_id is not null;
create unique index reactions_message_user_idx on public.reactions (message_id, user_id) where message_id is not null;
create index reactions_user_idx on public.reactions (user_id);
create index reactions_group_idx on public.reactions (group_id);

alter table public.reactions enable row level security;
revoke all on public.reactions from public, anon, authenticated;
grant all on public.reactions to service_role;

-- Classe d'une cible, ou null si elle n'existe pas. Seul endroit qui sait lire les
-- trois sortes de cible.
create function private.reaction_target_group(p_kind text, p_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'note' then (select group_id from public.notes where id = p_id)
    when 'comment' then (select group_id from public.note_comments where id = p_id)
    when 'message' then (select group_id from public.channel_messages where id = p_id)
  end
$$;

-- Pose, change ou retire (p_emoji null) ma réaction sur une cible.
create function public.set_reaction(p_kind text, p_id uuid, p_emoji text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_group uuid;
begin
  if v_me is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_kind not in ('note', 'comment', 'message') then
    raise exception 'invalid_kind' using errcode = '22023';
  end if;
  v_group := private.reaction_target_group(p_kind, p_id);
  if v_group is null or not private.is_member(v_group) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  delete from public.reactions r
  where r.user_id = v_me
    and case p_kind
      when 'note' then r.note_id = p_id
      when 'comment' then r.comment_id = p_id
      else r.message_id = p_id
    end;

  if p_emoji is not null then
    insert into public.reactions (group_id, user_id, note_id, comment_id, message_id, emoji)
    values (
      v_group, v_me,
      case when p_kind = 'note' then p_id end,
      case when p_kind = 'comment' then p_id end,
      case when p_kind = 'message' then p_id end,
      p_emoji
    );
  end if;
end;
$$;

-- Réactions d'une liste de cibles d'une même sorte : un compteur par emoji, et la
-- mienne. Les cibles d'une classe dont je ne suis pas membre ne renvoient rien.
create function public.list_reactions(p_kind text, p_ids uuid[])
returns table (target_id uuid, emoji text, total integer, mine boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case p_kind when 'note' then r.note_id when 'comment' then r.comment_id else r.message_id end,
    r.emoji,
    count(*)::integer,
    bool_or(r.user_id = (select auth.uid()))
  from public.reactions r
  where cardinality(p_ids) <= 500
    and case p_kind
      when 'note' then r.note_id = any (p_ids)
      when 'comment' then r.comment_id = any (p_ids)
      when 'message' then r.message_id = any (p_ids)
      else false
    end
    and private.is_member(r.group_id)
  group by 1, 2
$$;

-- Chat : une réaction sur un message prévient les écrans ouverts du salon (même canal
-- temps réel que les nouveaux messages).
create function private.announce_message_reaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_message uuid := coalesce(new.message_id, old.message_id);
  v_channel uuid;
begin
  if v_message is null then
    return null;
  end if;
  select channel_id into v_channel from public.channel_messages where id = v_message;
  if v_channel is not null then
    perform realtime.send(jsonb_build_object('channel_id', v_channel), 'change', 'chat:' || v_channel::text, true);
  end if;
  return null;
end;
$$;
create trigger reactions_announce_chat
  after insert or delete on public.reactions
  for each row execute function private.announce_message_reaction();

revoke all on function
  public.set_reaction(text, uuid, text), public.list_reactions(text, uuid[]),
  private.reaction_target_group(text, uuid), private.announce_message_reaction()
  from public, anon, authenticated;
grant execute on function public.set_reaction(text, uuid, text), public.list_reactions(text, uuid[])
  to authenticated;
