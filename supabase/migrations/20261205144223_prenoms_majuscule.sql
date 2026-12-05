-- =============================================================================
-- Prénoms : une seule règle de présentation, tenue par la base pour tous les
-- chemins (inscription, Google, page Profil) : espaces retirés, première lettre
-- en majuscule (« charles » → « Charles », « jean-marc » → « Jean-marc »).
-- =============================================================================

create function private.clean_first_name(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name is null or btrim(p_name) = '' then null
    else upper(left(btrim(p_name), 1)) || substr(btrim(p_name), 2)
  end
$$;

create function private.normalize_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.first_name := private.clean_first_name(new.first_name);
  return new;
end;
$$;

create trigger profiles_normalize
  before insert or update of first_name on public.profiles
  for each row execute function private.normalize_profile();

-- Les prénoms déjà enregistrés passent par la même règle.
update public.profiles set first_name = first_name where first_name is not null;

revoke all on function private.clean_first_name(text), private.normalize_profile() from public, anon;
