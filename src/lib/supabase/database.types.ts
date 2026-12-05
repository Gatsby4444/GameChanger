// Types de la base, au format produit par `supabase gen types typescript`.
// ÉCRIT À LA MAIN le 2026-12-05 d'après supabase/migrations/ (la base n'existait
// pas encore) : à régénérer avec `npm run db:types` dès que le projet Supabase
// est lié, puis comparer le diff.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Rel = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "13.0.5";
  };
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          first_name: string | null;
          avatar_url: string | null;
          focus_visibility: Database["public"]["Enums"]["focus_visibility"];
          created_at: string;
        };
        Insert: {
          id: string;
          first_name?: string | null;
          avatar_url?: string | null;
          focus_visibility?: Database["public"]["Enums"]["focus_visibility"];
          created_at?: string;
        };
        Update: {
          first_name?: string | null;
          avatar_url?: string | null;
          focus_visibility?: Database["public"]["Enums"]["focus_visibility"];
        };
        Relationships: Rel[];
      };
      establishments: {
        Row: {
          id: string;
          name: string;
          city: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          city: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: { name?: string; city?: string };
        Relationships: Rel[];
      };
      groups: {
        Row: {
          id: string;
          establishment_id: string;
          name: string;
          invite_code: string;
          invite_token: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          establishment_id: string;
          name: string;
          invite_code: string;
          invite_token: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: { name?: string; invite_code?: string; invite_token?: string };
        Relationships: [
          {
            foreignKeyName: "groups_establishment_id_fkey";
            columns: ["establishment_id"];
            isOneToOne: false;
            referencedRelation: "establishments";
            referencedColumns: ["id"];
          },
        ];
      };
      group_members: {
        Row: {
          group_id: string;
          user_id: string;
          role: Database["public"]["Enums"]["member_role"];
          joined_at: string;
        };
        Insert: {
          group_id: string;
          user_id: string;
          role?: Database["public"]["Enums"]["member_role"];
          joined_at?: string;
        };
        Update: { role?: Database["public"]["Enums"]["member_role"] };
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      channels: {
        Row: {
          id: string;
          group_id: string;
          name: string;
          position: number;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          name: string;
          position?: number;
          created_by?: string | null;
          created_at?: string;
        };
        Update: { name?: string; position?: number };
        Relationships: Rel[];
      };
      sessions: {
        Row: {
          id: string;
          group_id: string;
          channel_id: string;
          session_date: string;
          title: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id?: string;
          channel_id: string;
          session_date: string;
          title: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: { session_date?: string; title?: string };
        Relationships: [
          {
            foreignKeyName: "sessions_channel_id_fkey";
            columns: ["channel_id"];
            isOneToOne: false;
            referencedRelation: "channels";
            referencedColumns: ["id"];
          },
        ];
      };
      notes: {
        Row: {
          id: string;
          group_id: string;
          session_id: string;
          author_id: string;
          source: Database["public"]["Enums"]["note_source"];
          is_teacher_doc: boolean;
          storage_paths: string[];
          page_count: number;
          text_content: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id?: string;
          session_id: string;
          author_id: string;
          source: Database["public"]["Enums"]["note_source"];
          is_teacher_doc?: boolean;
          storage_paths?: string[];
          page_count?: number;
          text_content?: string | null;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "notes_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notes_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      note_transcriptions: {
        Row: {
          note_id: string;
          group_id: string;
          status: Database["public"]["Enums"]["transcription_status"];
          content_md: string | null;
          model: string | null;
          attempts: number;
          error_code: string | null;
          started_at: string | null;
          updated_at: string;
        };
        Insert: {
          note_id: string;
          group_id?: string;
          status?: Database["public"]["Enums"]["transcription_status"];
          content_md?: string | null;
          model?: string | null;
          attempts?: number;
          error_code?: string | null;
          started_at?: string | null;
          updated_at?: string;
        };
        Update: {
          status?: Database["public"]["Enums"]["transcription_status"];
          content_md?: string | null;
          model?: string | null;
          error_code?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "note_transcriptions_note_id_fkey";
            columns: ["note_id"];
            isOneToOne: true;
            referencedRelation: "notes";
            referencedColumns: ["id"];
          },
        ];
      };
      note_thanks: {
        Row: { id: string; note_id: string; group_id: string; user_id: string; created_at: string };
        Insert: {
          id?: string;
          note_id: string;
          group_id?: string;
          user_id: string;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "note_thanks_note_id_fkey";
            columns: ["note_id"];
            isOneToOne: false;
            referencedRelation: "notes";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_courses: {
        Row: {
          id: string;
          group_id: string;
          session_id: string;
          version: number;
          payload: Json;
          notes_count: number;
          note_ids: string[];
          model: string;
          generated_at: string;
        };
        Insert: {
          id?: string;
          group_id?: string;
          session_id: string;
          version: number;
          payload: Json;
          notes_count: number;
          note_ids: string[];
          model: string;
          generated_at?: string;
        };
        Update: Record<string, never>;
        Relationships: Rel[];
      };
      course_generation_state: {
        Row: {
          session_id: string;
          last_started_at: string | null;
          lease_until: string | null;
          last_error: string | null;
        };
        Insert: {
          session_id: string;
          last_started_at?: string | null;
          lease_until?: string | null;
          last_error?: string | null;
        };
        Update: {
          last_started_at?: string | null;
          lease_until?: string | null;
          last_error?: string | null;
        };
        Relationships: Rel[];
      };
      ai_messages: {
        Row: {
          id: string;
          group_id: string;
          session_id: string;
          user_id: string;
          role: Database["public"]["Enums"]["ai_role"];
          content: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id?: string;
          session_id: string;
          user_id: string;
          role: Database["public"]["Enums"]["ai_role"];
          content: string;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: Rel[];
      };
      focus_sessions: {
        Row: {
          id: string;
          user_id: string;
          group_id: string;
          channel_id: string | null;
          started_at: string;
          last_heartbeat_at: string;
          ended_at: string | null;
          validated_seconds: number;
          points_awarded: number;
        };
        Insert: {
          id?: string;
          user_id: string;
          group_id: string;
          channel_id?: string | null;
          started_at?: string;
          last_heartbeat_at?: string;
          ended_at?: string | null;
          validated_seconds?: number;
          points_awarded?: number;
        };
        Update: Record<string, never>;
        Relationships: Rel[];
      };
      points_ledger: {
        Row: {
          id: number;
          user_id: string;
          group_id: string;
          reason: Database["public"]["Enums"]["points_reason"];
          points: number;
          note_id: string | null;
          thanks_id: string | null;
          focus_session_id: string | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          group_id: string;
          reason: Database["public"]["Enums"]["points_reason"];
          points: number;
          note_id?: string | null;
          thanks_id?: string | null;
          focus_session_id?: string | null;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: Rel[];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      create_group: {
        Args: {
          p_name: string;
          p_establishment_id?: string | null;
          p_establishment_name?: string | null;
          p_establishment_city?: string | null;
        };
        Returns: string;
      };
      join_group: { Args: { p_kind: string; p_value: string }; Returns: string };
      regenerate_invite: { Args: { p_group_id: string }; Returns: undefined };
      search_establishments: {
        Args: { p_query: string };
        Returns: { id: string; name: string; city: string; groups_count: number }[];
      };
      list_establishment_groups: {
        Args: { p_establishment_id: string };
        Returns: { id: string; name: string; member_count: number; is_member: boolean }[];
      };
      focus_start: {
        Args: { p_group_id: string; p_channel_id?: string | null };
        Returns: { id: string; started_at: string }[];
      };
      focus_heartbeat: {
        Args: { p_session_id: string };
        Returns: { validated_seconds: number; active: boolean }[];
      };
      focus_stop: {
        Args: { p_session_id: string; p_ended_at?: string | null };
        Returns: { validated_seconds: number }[];
      };
      group_focus_today: { Args: { p_group_id: string }; Returns: number };
      my_points_total: { Args: never; Returns: number };
      top_contributors: {
        Args: { p_group_id: string };
        Returns: { user_id: string; first_name: string | null; points: number; rank: number }[];
      };
      session_course_progress: {
        Args: { p_session_id: string };
        Returns: {
          ready_count: number;
          teacher_ready_count: number;
          pending_count: number;
          missing: number;
          latest_version: number | null;
          latest_generated_at: string | null;
          latest_ready_at: string | null;
        }[];
      };
      claim_course_generation: {
        Args: { p_session_id: string; p_force?: boolean };
        Returns: boolean;
      };
      release_course_generation: {
        Args: { p_session_id: string; p_error?: string | null };
        Returns: undefined;
      };
      insert_ai_course: {
        Args: { p_session_id: string; p_payload: Json; p_note_ids: string[]; p_model: string };
        Returns: number;
      };
      claim_transcription: { Args: { p_note_id: string }; Returns: boolean };
      consume_ai_question: {
        Args: { p_user_id: string; p_session_id: string; p_content: string; p_daily_limit: number };
        Returns: string | null;
      };
      ai_questions_left: { Args: { p_daily_limit: number }; Returns: number };
    };
    Enums: {
      focus_visibility: "class" | "groups" | "nobody" | "contacts";
      member_role: "admin" | "member";
      note_source: "photo" | "pdf" | "text";
      transcription_status: "pending" | "ready" | "unreadable" | "failed";
      ai_role: "user" | "assistant";
      points_reason: "note_ready" | "thanks_received" | "focus";
    };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicSchema = Database["public"];
export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];
