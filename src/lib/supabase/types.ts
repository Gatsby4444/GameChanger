// Types de la base utilisés par l'application : les types générés
// (database.types.ts, à ne jamais modifier à la main) + une seule correction.
//
// La colonne group_id des tables filles est posée par un déclencheur à partir du
// parent (voir supabase/migrations/…_fonctions_metier.sql) : le navigateur ne la
// fournit jamais. Le générateur ne peut pas le savoir et la déclare obligatoire à
// l'insertion ; on la rend facultative ici, et seulement ici.
import type { Database as Generated, Json } from "./database.types";

type PublicSchema = Generated["public"];
type GeneratedTables = PublicSchema["Tables"];

/** Tables dont group_id est rempli par déclencheur. */
type TriggerGroupTables =
  | "sessions"
  | "notes"
  | "note_transcriptions"
  | "note_thanks"
  | "ai_courses"
  | "ai_messages"
  | "ai_threads";

type GroupFromTrigger<K extends TriggerGroupTables> = Omit<GeneratedTables[K], "Insert"> & {
  Insert: Omit<GeneratedTables[K]["Insert"], "group_id"> & { group_id?: never };
};

export type Database = Omit<Generated, "public"> & {
  public: Omit<PublicSchema, "Tables"> & {
    Tables: Omit<GeneratedTables, TriggerGroupTables> & {
      [K in TriggerGroupTables]: GroupFromTrigger<K>;
    };
  };
};

export type { Json };
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];
