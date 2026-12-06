-- Thème de couleurs choisi par l'élève (Profil). Retenu sur le compte : il le
-- retrouve sur tous ses appareils. « lagon » par défaut (décision de Jay, 2026-12-06).
-- À ne pas confondre avec les objets Flows de genre « theme » (décor de la classe).
alter table public.profiles
  add column color_theme text not null default 'lagon'
  check (color_theme in ('lagon', 'rose', 'mix', 'graphite'));

-- L'élève ne modifie que SA ligne (politique profiles_update_self) et seulement
-- les colonnes accordées : on ajoute celle-ci.
grant update (color_theme) on public.profiles to authenticated;
