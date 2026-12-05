-- =============================================================================
-- « Précisions pour l'IA » : quelques mots de l'élève sur sa fiche (« la page 2
-- est l'exercice corrigé au tableau »). Provenance : utilisateur. Donné à l'IA
-- comme une information sur la fiche, jamais comme une consigne.
-- =============================================================================
alter table public.notes
  add column student_context text
  check (student_context is null or char_length(student_context) between 1 and 300);

grant insert (student_context) on public.notes to authenticated;
