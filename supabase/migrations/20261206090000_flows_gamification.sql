-- =============================================================================
-- Flows : la gamification de VBA (carte blanche de Jay, 2026-12-06).
--
-- Ce qu'on gagne : de l'XP (registre points_ledger, écrit par le serveur seul),
-- qui fait monter son NIVEAU et celui de sa CLASSE. Ce qui fait revenir : la
-- SÉRIE de jours de travail (avec gels), les séries À DEUX avec ses amis, les
-- QUÊTES du jour et la QUÊTE DE CLASSE de la semaine. Ce qu'on débloque : des
-- OBJETS (cadres de photo, flammes, emojis ; pour la classe : bannières,
-- textures, thème, pack d'emojis, badge), révélés dans un « mot plié ».
--
-- Principes :
-- - Tout ce qui se déduit se CALCULE (série, niveau, progression des quêtes,
--   badges) ; on ne stocke que ce qui ne se déduit pas : gels possédés et
--   utilisés, quêtes réclamées, objets obtenus, objets portés, « ça m'a aidé ».
-- - Les règles qui dépendent du jour reçoivent la date en paramètre (testables).
-- - Les élèves n'ont aucun droit direct sur ces tables : fonctions SQL.
-- =============================================================================

-- ------------------------------------------------------------------ réglages
create function private.streak_min_focus_seconds() returns integer
language sql immutable set search_path = '' as $$ select 600 $$;

-- XP cumulé pour atteindre le niveau n + 1 : 100, 250, 450, 700, 1000…
create function private.level_threshold(p_n integer) returns integer
language sql immutable set search_path = '' as $$ select 25 * p_n * (p_n + 3) $$;

-- Niveau atteint avec p_xp (1 au départ).
create function private.level_of(p_xp integer) returns integer
language plpgsql immutable set search_path = '' as $$
declare v_level integer := 1;
begin
  while private.level_threshold(v_level) <= p_xp and v_level < 200 loop
    v_level := v_level + 1;
  end loop;
  return v_level;
end;
$$;

-- Paliers de la classe : ceux d'un élève, multipliés par le nombre d'élèves
-- (3 au moins) et divisés par 2 : chaque classe avance au même rythme si chacun
-- travaille autant (décision de Jay).
create function private.class_threshold(p_n integer, p_members integer) returns integer
language sql immutable set search_path = '' as $$
  select private.level_threshold(p_n) * greatest(p_members, 3) / 2
$$;

create function private.class_level_of(p_xp integer, p_members integer) returns integer
language plpgsql immutable set search_path = '' as $$
declare v_level integer := 1;
begin
  while private.class_threshold(v_level, p_members) <= p_xp and v_level < 200 loop
    v_level := v_level + 1;
  end loop;
  return v_level;
end;
$$;

-- ------------------------------------------------------------------ XP : nouvelles sources
alter type public.points_reason add value if not exists 'helpful_received';
alter type public.points_reason add value if not exists 'quest';
alter type public.points_reason add value if not exists 'class_quest';
alter type public.activity_kind add value if not exists 'comment_helpful';

-- (Suite dans 20261206090100_flows_moteur.sql : une nouvelle valeur de type ne
-- peut servir qu'une fois la migration qui l'ajoute terminée.)
