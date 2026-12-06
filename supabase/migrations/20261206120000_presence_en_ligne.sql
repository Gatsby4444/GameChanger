-- Qui est connecté (en-tête de l'Accueil) : les amis et camarades qui ont l'app
-- ouverte en ce moment, en focus ou non.
--
-- Choix : un « battement » envoyé par l'app ouverte (toutes les 60 s, seulement
-- quand l'onglet est visible) et lu par une fonction du serveur, plutôt que la
-- Presence temps réel de Supabase. La raison : la règle « qui me voit » doit être
-- appliquée par le serveur, personne par personne ; un canal de Presence montre
-- tous ses abonnés à tous ses abonnés.
--
-- La table ne contient que l'instant du dernier passage : elle change à un tout
-- autre rythme que le profil, d'où une table à part (CLAUDE.md, « deux sources qui
-- ne changent pas au même rythme ne partagent pas le même objet »).

create table public.presence (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  last_seen_at timestamptz not null default now()
);
alter table public.presence enable row level security;
-- Aucun accès direct : seules les deux fonctions ci-dessous la lisent ou l'écrivent.
revoke all on public.presence from public, anon, authenticated;
grant all on public.presence to service_role;

-- « Je suis là. » Une écriture au plus toutes les 20 s par élève, quoi qu'envoie l'app.
create function public.touch_presence()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.presence (user_id, last_seen_at)
  select (select auth.uid()), now()
  where (select auth.uid()) is not null
  on conflict (user_id) do update
    set last_seen_at = excluded.last_seen_at
    where public.presence.last_seen_at < now() - interval '20 seconds'
$$;

-- Les personnes connectées que j'ai le droit de voir : camarades d'une de mes
-- classes et amis, selon LEUR réglage « Qui me voit » (le même que pour le focus) :
--   classe / groupes : ceux qui partagent une classe avec moi ;
--   contacts         : en plus, leurs amis ;
--   personne         : personne.
-- Connecté = un battement il y a moins de 2 minutes. En focus d'abord, puis amis.
create function public.list_people_online()
returns table (
  user_id uuid, first_name text, avatar_path text, in_focus boolean, is_friend boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select x.user_id, x.first_name, x.avatar_path, x.in_focus, x.is_friend
  from (
    select pr.user_id, p.first_name, p.avatar_url as avatar_path,
      exists (
        select 1 from public.focus_sessions s
        where s.user_id = pr.user_id and s.ended_at is null
          and s.last_heartbeat_at > now() - interval '90 seconds'
      ) as in_focus,
      private.is_friend(pr.user_id) as is_friend,
      pr.last_seen_at
    from public.presence pr
    join public.profiles p on p.id = pr.user_id
    where pr.last_seen_at > now() - interval '2 minutes'
      and pr.user_id <> (select auth.uid())
      and not private.is_blocked_between(pr.user_id)
      and case p.focus_visibility
        when 'class' then private.shares_group(pr.user_id)
        when 'groups' then private.shares_group(pr.user_id)
        when 'contacts' then private.shares_group(pr.user_id) or private.is_friend(pr.user_id)
        else false
      end
  ) x
  order by x.in_focus desc, x.is_friend desc, x.last_seen_at desc
  limit 30
$$;

revoke all on function public.touch_presence(), public.list_people_online()
  from public, anon, authenticated;
grant execute on function public.touch_presence(), public.list_people_online() to authenticated;
