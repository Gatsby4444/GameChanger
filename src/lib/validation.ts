import { z } from "zod";
import { Constants } from "./supabase/database.types";

/**
 * Identifiant d'une ligne de la base (uuid Postgres). zod 4 `RowId` exige en
 * plus une version et une variante « RFC 9562 » : il refusait des identifiants
 * que Postgres accepte (ceux du seed de démo). La base décide si l'identifiant
 * existe et si l'élève y a droit ; ici on ne vérifie que la forme.
 */
export const RowId = z.guid();

/**
 * Réglage « Qui me voit » du mode focus. La liste des valeurs vient de la base
 * (types générés) : une option ajoutée en base est acceptée ici sans rien
 * recopier. L'option « Mes classes et mes amis » avait été refusée parce que
 * cette liste était écrite à la main.
 */
export const FocusVisibilityInput = z.enum(Constants.public.Enums.focus_visibility);

/** Rôle dans une classe (même principe : la liste vient de la base). */
export const MemberRoleInput = z.enum(Constants.public.Enums.member_role);

/** Groupe d'une matière : une lettre de A à Z, ou aucun (la base tient la même règle). */
export const SectionInput = z
  .string()
  .regex(/^[A-Z]$/)
  .nullable();
