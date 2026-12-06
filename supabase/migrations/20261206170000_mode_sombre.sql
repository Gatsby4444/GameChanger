-- Mode d'affichage choisi par l'élève (Profil ou bouton de la barre du haut) :
-- « auto » suit le réglage du téléphone, « light » = clair, « dark » = sombre
-- (décision de Jay, 2026-12-06 : un mode sombre pour CHACUN des 4 thèmes).
-- Indépendant de color_theme : la couleur et le mode se combinent.
-- Retenu sur le compte, comme le thème : l'élève le retrouve sur tous ses appareils.
alter table public.profiles
  add column color_mode text not null default 'auto'
  check (color_mode in ('auto', 'light', 'dark'));

-- L'élève ne modifie que SA ligne (politique profiles_update_self) et seulement
-- les colonnes accordées : on ajoute celle-ci.
grant update (color_mode) on public.profiles to authenticated;
