-- =============================================================================
-- Type de contenu d'une fiche, déterminé par l'IA à la lecture (provenance IA,
-- rangé avec la transcription) : cours, exercice, brouillon de calcul ou autre.
-- Sert au cours fusionné (un brouillon n'y est pas recopié) et à l'affichage.
-- null = pas encore déterminé (fiches texte, fiches lues avant cette migration).
-- =============================================================================
create type public.note_content_kind as enum ('cours', 'exercice', 'brouillon', 'autre');

alter table public.note_transcriptions add column content_kind public.note_content_kind;
