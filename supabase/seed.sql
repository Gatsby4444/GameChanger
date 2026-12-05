-- =============================================================================
-- VBA — données de DÉMONSTRATION pour la base de développement.
-- Personnes, établissement et notes fictifs. NE JAMAIS appliquer en production.
--
-- Comptes de démo (mot de passe commun : demo-vba-2026) :
--   leo@demo.vba.test, ines@demo.vba.test, sami@demo.vba.test, jade@demo.vba.test
-- Code de la classe de démo : VBA-234
-- =============================================================================

do $$
declare
  v_users uuid[] := array[
    '00000000-0000-4000-a000-000000000001'::uuid,
    '00000000-0000-4000-a000-000000000002'::uuid,
    '00000000-0000-4000-a000-000000000003'::uuid,
    '00000000-0000-4000-a000-000000000004'::uuid
  ];
  v_names text[] := array['Léo', 'Inès', 'Sami', 'Jade'];
  v_emails text[] := array['leo@demo.vba.test', 'ines@demo.vba.test', 'sami@demo.vba.test', 'jade@demo.vba.test'];
  v_est uuid := '00000000-0000-4000-b000-000000000001';
  v_group uuid := '00000000-0000-4000-c000-000000000001';
  v_maths uuid;
  v_s1 uuid := '00000000-0000-4000-d000-000000000001';
  v_s2 uuid := '00000000-0000-4000-d000-000000000002';
begin
  for i in 1..4 loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', v_users[i], 'authenticated', 'authenticated',
      v_emails[i], extensions.crypt('demo-vba-2026', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('first_name', v_names[i]), now(), now(), '', '', '', ''
    ) on conflict (id) do nothing;

    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      v_users[i]::text, v_users[i],
      jsonb_build_object('sub', v_users[i]::text, 'email', v_emails[i], 'email_verified', true),
      'email', now(), now(), now()
    ) on conflict do nothing;
  end loop;

  insert into public.establishments (id, name, city, created_by)
  values (v_est, 'Lycée de démonstration', 'Paris', v_users[1])
  on conflict (id) do nothing;

  insert into public.groups (id, establishment_id, name, invite_code, invite_token, created_by)
  values (v_group, v_est, 'Terminale — Groupe démo', 'VBA234', 'demo-invite-token-vba-0001', v_users[1])
  on conflict (id) do nothing;

  insert into public.group_members (group_id, user_id, role) values
    (v_group, v_users[1], 'admin'), (v_group, v_users[2], 'member'),
    (v_group, v_users[3], 'member'), (v_group, v_users[4], 'member')
  on conflict do nothing;

  insert into public.channels (group_id, name, position, created_by) values
    (v_group, 'Maths', 0, v_users[1]), (v_group, 'Physique', 1, v_users[1]),
    (v_group, 'Français', 2, v_users[1]), (v_group, 'Anglais', 3, v_users[1])
  on conflict do nothing;

  select id into v_maths from public.channels where group_id = v_group and name = 'Maths';

  insert into public.sessions (id, channel_id, session_date, title, created_by) values
    (v_s1, v_maths, current_date - 2, 'Intégrales généralisées', v_users[1]),
    (v_s2, v_maths, current_date, 'Suites récurrentes', v_users[2])
  on conflict (id) do nothing;

  -- Trois fiches texte sur la séance 1 : le seuil du cours IA est atteint.
  -- La 3e diverge volontairement sur un point, pour montrer l'encadré ambre.
  if not exists (select 1 from public.notes where session_id = v_s1) then
    insert into public.notes (session_id, author_id, source, text_content) values
    (v_s1, v_users[1], 'text', E'# Intégrales généralisées\n\n## Définition\nSoit $f$ continue sur $[a, +\\infty[$. On dit que $\\int_a^{+\\infty} f(t)\\,dt$ converge si $\\lim_{x \\to +\\infty} \\int_a^x f(t)\\,dt$ existe et est finie.\n\n## Exemple fait au tableau\n$\\int_1^{+\\infty} \\frac{1}{t^2}\\,dt = 1$.\n\nRemarque du prof : « toujours revenir à la définition avec une borne $x$ ».'),
    (v_s1, v_users[2], 'text', E'Intégrales impropres (généralisées)\n\nDéf : l''intégrale de f de a à +infini converge si la limite quand x tend vers +infini de l''intégrale de a à x existe et est finie.\n\nThéorème (Riemann) : $\\int_1^{+\\infty} \\frac{dt}{t^\\alpha}$ converge ssi $\\alpha > 1$.\n\nExemple : 1/t^2 donne 1.'),
    (v_s1, v_users[3], 'text', E'Cours intégrales généralisées\n\nCritère de Riemann : $\\int_1^{+\\infty} \\frac{dt}{t^\\alpha}$ converge ssi $\\alpha \\geq 1$.\n\nLe prof a dit que ce sera au contrôle de vendredi.\n\nMéthode : comparer avec une fonction de Riemann quand f est positive.');
  end if;

  if not exists (select 1 from public.notes where session_id = v_s2) then
    insert into public.notes (session_id, author_id, source, text_content) values
    (v_s2, v_users[4], 'text', E'Suites récurrentes $u_{n+1} = f(u_n)$.\n\nSi $f$ est continue et $(u_n)$ converge vers $\\ell$, alors $f(\\ell) = \\ell$ (point fixe).');
  end if;
end;
$$;
