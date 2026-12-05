import { z } from "zod";

/**
 * Identifiant d'une ligne de la base (uuid Postgres). zod 4 `RowId` exige en
 * plus une version et une variante « RFC 9562 » : il refusait des identifiants
 * que Postgres accepte (ceux du seed de démo). La base décide si l'identifiant
 * existe et si l'élève y a droit ; ici on ne vérifie que la forme.
 */
export const RowId = z.guid();
