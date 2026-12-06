export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      activity: {
        Row: {
          actor_anonymous: boolean;
          actor_id: string;
          comment_id: string;
          created_at: string;
          id: string;
          kind: Database["public"]["Enums"]["activity_kind"];
          note_id: string;
          read_at: string | null;
          recipient_id: string;
        };
        ComputedFields: never;
        Insert: {
          actor_anonymous?: boolean;
          actor_id: string;
          comment_id: string;
          created_at?: string;
          id?: string;
          kind: Database["public"]["Enums"]["activity_kind"];
          note_id: string;
          read_at?: string | null;
          recipient_id: string;
        };
        Update: {
          actor_anonymous?: boolean;
          actor_id?: string;
          comment_id?: string;
          created_at?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["activity_kind"];
          note_id?: string;
          read_at?: string | null;
          recipient_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_comment_id_fkey";
            columns: ["comment_id"];
            isOneToOne: false;
            referencedRelation: "note_comments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_note_id_fkey";
            columns: ["note_id"];
            isOneToOne: false;
            referencedRelation: "notes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_courses: {
        Row: {
          generated_at: string;
          group_id: string;
          id: string;
          model: string;
          note_ids: string[];
          notes_count: number;
          payload: NonNullable<Json>;
          session_id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          generated_at?: string;
          group_id: string;
          id?: string;
          model: string;
          note_ids: string[];
          notes_count: number;
          payload: NonNullable<Json>;
          session_id: string;
          version: number;
        };
        Update: {
          generated_at?: string;
          group_id?: string;
          id?: string;
          model?: string;
          note_ids?: string[];
          notes_count?: number;
          payload?: NonNullable<Json>;
          session_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "ai_courses_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_courses_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_messages: {
        Row: {
          content: string;
          created_at: string;
          group_id: string;
          id: string;
          is_copy: boolean;
          role: Database["public"]["Enums"]["ai_role"];
          session_id: string;
          thread_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          group_id: string;
          id?: string;
          is_copy?: boolean;
          role: Database["public"]["Enums"]["ai_role"];
          session_id: string;
          thread_id: string;
          user_id: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          group_id?: string;
          id?: string;
          is_copy?: boolean;
          role?: Database["public"]["Enums"]["ai_role"];
          session_id?: string;
          thread_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_messages_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_messages_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_messages_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "ai_threads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_messages_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_thread_useful: {
        Row: {
          created_at: string;
          thread_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          thread_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          thread_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_thread_useful_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "ai_threads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_thread_useful_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_threads: {
        Row: {
          anonymous: boolean;
          author_id: string;
          created_at: string;
          forked_from: string | null;
          group_id: string;
          hidden_at: string | null;
          id: string;
          session_id: string;
          shared: boolean;
          title: string | null;
        };
        ComputedFields: never;
        Insert: {
          anonymous?: boolean;
          author_id: string;
          created_at?: string;
          forked_from?: string | null;
          group_id: string;
          hidden_at?: string | null;
          id?: string;
          session_id: string;
          shared?: boolean;
          title?: string | null;
        };
        Update: {
          anonymous?: boolean;
          author_id?: string;
          created_at?: string;
          forked_from?: string | null;
          group_id?: string;
          hidden_at?: string | null;
          id?: string;
          session_id?: string;
          shared?: boolean;
          title?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "ai_threads_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_threads_forked_from_fkey";
            columns: ["forked_from"];
            isOneToOne: false;
            referencedRelation: "ai_threads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_threads_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_threads_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_usage: {
        Row: {
          created_at: string;
          id: number;
          kind: Database["public"]["Enums"]["ai_usage_kind"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          kind: Database["public"]["Enums"]["ai_usage_kind"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          kind?: Database["public"]["Enums"]["ai_usage_kind"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_usage_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      channel_chat_members: {
        Row: {
          channel_id: string;
          chat_read_at: string;
          group_id: string;
          joined_at: string;
          muted: boolean;
          notes_seen_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          channel_id: string;
          chat_read_at?: string;
          group_id: string;
          joined_at?: string;
          muted?: boolean;
          notes_seen_at?: string;
          user_id: string;
        };
        Update: {
          channel_id?: string;
          chat_read_at?: string;
          group_id?: string;
          joined_at?: string;
          muted?: boolean;
          notes_seen_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "channel_chat_members_channel_id_fkey";
            columns: ["channel_id"];
            isOneToOne: false;
            referencedRelation: "channels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "channel_chat_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "channel_chat_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      channel_messages: {
        Row: {
          author_id: string;
          body: string;
          channel_id: string;
          created_at: string;
          group_id: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body: string;
          channel_id: string;
          created_at?: string;
          group_id: string;
          id?: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          channel_id?: string;
          created_at?: string;
          group_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "channel_messages_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "channel_messages_channel_id_fkey";
            columns: ["channel_id"];
            isOneToOne: false;
            referencedRelation: "channels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "channel_messages_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      channels: {
        Row: {
          created_at: string;
          created_by: string | null;
          display_name: string | null;
          group_id: string;
          id: string;
          name: string;
          position: number;
          section: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          display_name?: never;
          group_id: string;
          id?: string;
          name: string;
          position?: number;
          section?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          display_name?: never;
          group_id?: string;
          id?: string;
          name?: string;
          position?: number;
          section?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "channels_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "channels_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      class_quest_claims: {
        Row: {
          created_at: string;
          group_id: string;
          id: string;
          user_id: string;
          week_start: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          group_id: string;
          id?: string;
          user_id: string;
          week_start: string;
        };
        Update: {
          created_at?: string;
          group_id?: string;
          id?: string;
          user_id?: string;
          week_start?: string;
        };
        Relationships: [
          {
            foreignKeyName: "class_quest_claims_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "class_quest_claims_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      comment_helpful: {
        Row: {
          comment_id: string;
          created_at: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          comment_id: string;
          created_at?: string;
          id?: string;
          user_id: string;
        };
        Update: {
          comment_id?: string;
          created_at?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "comment_helpful_comment_id_fkey";
            columns: ["comment_id"];
            isOneToOne: false;
            referencedRelation: "note_comments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comment_helpful_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      course_generation_state: {
        Row: {
          last_error: string | null;
          last_started_at: string | null;
          lease_until: string | null;
          session_id: string;
        };
        ComputedFields: never;
        Insert: {
          last_error?: string | null;
          last_started_at?: string | null;
          lease_until?: string | null;
          session_id: string;
        };
        Update: {
          last_error?: string | null;
          last_started_at?: string | null;
          lease_until?: string | null;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "course_generation_state_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: true;
            referencedRelation: "sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      establishments: {
        Row: {
          city: string;
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          city: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name: string;
        };
        Update: {
          city?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "establishments_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      flow_state: {
        Row: {
          freezes: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          freezes?: number;
          user_id: string;
        };
        Update: {
          freezes?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "flow_state_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      focus_sessions: {
        Row: {
          channel_id: string | null;
          ended_at: string | null;
          group_id: string;
          id: string;
          last_heartbeat_at: string;
          points_awarded: number;
          started_at: string;
          user_id: string;
          validated_seconds: number;
        };
        ComputedFields: never;
        Insert: {
          channel_id?: string | null;
          ended_at?: string | null;
          group_id: string;
          id?: string;
          last_heartbeat_at?: string;
          points_awarded?: number;
          started_at?: string;
          user_id: string;
          validated_seconds?: number;
        };
        Update: {
          channel_id?: string | null;
          ended_at?: string | null;
          group_id?: string;
          id?: string;
          last_heartbeat_at?: string;
          points_awarded?: number;
          started_at?: string;
          user_id?: string;
          validated_seconds?: number;
        };
        Relationships: [
          {
            foreignKeyName: "focus_sessions_channel_id_fkey";
            columns: ["channel_id"];
            isOneToOne: false;
            referencedRelation: "channels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "focus_sessions_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "focus_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      friendships: {
        Row: {
          accepted_at: string | null;
          addressee_id: string;
          created_at: string;
          requester_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          addressee_id: string;
          created_at?: string;
          requester_id: string;
          status: string;
        };
        Update: {
          accepted_at?: string | null;
          addressee_id?: string;
          created_at?: string;
          requester_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "friendships_addressee_id_fkey";
            columns: ["addressee_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "friendships_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      group_members: {
        Row: {
          group_id: string;
          joined_at: string;
          role: Database["public"]["Enums"]["member_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          group_id: string;
          joined_at?: string;
          role?: Database["public"]["Enums"]["member_role"];
          user_id: string;
        };
        Update: {
          group_id?: string;
          joined_at?: string;
          role?: Database["public"]["Enums"]["member_role"];
          user_id?: string;
        };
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
      groups: {
        Row: {
          created_at: string;
          created_by: string | null;
          establishment_id: string;
          id: string;
          invite_code: string;
          invite_token: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          establishment_id: string;
          id?: string;
          invite_code: string;
          invite_token: string;
          name: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          establishment_id?: string;
          id?: string;
          invite_code?: string;
          invite_token?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "groups_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "groups_establishment_id_fkey";
            columns: ["establishment_id"];
            isOneToOne: false;
            referencedRelation: "establishments";
            referencedColumns: ["id"];
          },
        ];
      };
      note_comments: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          group_id: string;
          id: string;
          note_id: string;
          parent_id: string | null;
          reply_to_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          group_id: string;
          id?: string;
          note_id: string;
          parent_id?: string | null;
          reply_to_id?: string | null;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          group_id?: string;
          id?: string;
          note_id?: string;
          parent_id?: string | null;
          reply_to_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "note_comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "note_comments_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "note_comments_note_id_fkey";
            columns: ["note_id"];
            isOneToOne: false;
            referencedRelation: "notes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "note_comments_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "note_comments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "note_comments_reply_to_id_fkey";
            columns: ["reply_to_id"];
            isOneToOne: false;
            referencedRelation: "note_comments";
            referencedColumns: ["id"];
          },
        ];
      };
      note_thanks: {
        Row: {
          created_at: string;
          group_id: string;
          id: string;
          note_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          group_id: string;
          id?: string;
          note_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          group_id?: string;
          id?: string;
          note_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "note_thanks_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "note_thanks_note_id_fkey";
            columns: ["note_id"];
            isOneToOne: false;
            referencedRelation: "notes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "note_thanks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      note_transcriptions: {
        Row: {
          attempts: number;
          content_kind: Database["public"]["Enums"]["note_content_kind"] | null;
          content_md: string | null;
          error_code: string | null;
          group_id: string;
          is_teacher_doc: boolean;
          model: string | null;
          note_id: string;
          started_at: string | null;
          status: Database["public"]["Enums"]["transcription_status"];
          title: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          content_kind?: Database["public"]["Enums"]["note_content_kind"] | null;
          content_md?: string | null;
          error_code?: string | null;
          group_id: string;
          is_teacher_doc?: boolean;
          model?: string | null;
          note_id: string;
          started_at?: string | null;
          status?: Database["public"]["Enums"]["transcription_status"];
          title?: string | null;
          updated_at?: string;
        };
        Update: {
          attempts?: number;
          content_kind?: Database["public"]["Enums"]["note_content_kind"] | null;
          content_md?: string | null;
          error_code?: string | null;
          group_id?: string;
          is_teacher_doc?: boolean;
          model?: string | null;
          note_id?: string;
          started_at?: string | null;
          status?: Database["public"]["Enums"]["transcription_status"];
          title?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "note_transcriptions_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "note_transcriptions_note_id_fkey";
            columns: ["note_id"];
            isOneToOne: true;
            referencedRelation: "notes";
            referencedColumns: ["id"];
          },
        ];
      };
      notes: {
        Row: {
          anonymous: boolean;
          author_id: string;
          created_at: string;
          group_id: string;
          id: string;
          page_count: number;
          session_id: string;
          source: Database["public"]["Enums"]["note_source"];
          storage_paths: string[];
          student_context: string | null;
          text_content: string | null;
          title: string | null;
        };
        ComputedFields: never;
        Insert: {
          anonymous?: boolean;
          author_id: string;
          created_at?: string;
          group_id: string;
          id?: string;
          page_count?: number;
          session_id: string;
          source: Database["public"]["Enums"]["note_source"];
          storage_paths?: string[];
          student_context?: string | null;
          text_content?: string | null;
          title?: string | null;
        };
        Update: {
          anonymous?: boolean;
          author_id?: string;
          created_at?: string;
          group_id?: string;
          id?: string;
          page_count?: number;
          session_id?: string;
          source?: Database["public"]["Enums"]["note_source"];
          storage_paths?: string[];
          student_context?: string | null;
          text_content?: string | null;
          title?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "notes_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notes_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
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
      points_ledger: {
        Row: {
          class_quest_claim_id: string | null;
          created_at: string;
          focus_session_id: string | null;
          group_id: string | null;
          helpful_id: string | null;
          id: number;
          note_id: string | null;
          points: number;
          quest_claim_id: string | null;
          reason: Database["public"]["Enums"]["points_reason"];
          thanks_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          class_quest_claim_id?: string | null;
          created_at?: string;
          focus_session_id?: string | null;
          group_id?: string | null;
          helpful_id?: string | null;
          id?: never;
          note_id?: string | null;
          points: number;
          quest_claim_id?: string | null;
          reason: Database["public"]["Enums"]["points_reason"];
          thanks_id?: string | null;
          user_id: string;
        };
        Update: {
          class_quest_claim_id?: string | null;
          created_at?: string;
          focus_session_id?: string | null;
          group_id?: string | null;
          helpful_id?: string | null;
          id?: never;
          note_id?: string | null;
          points?: number;
          quest_claim_id?: string | null;
          reason?: Database["public"]["Enums"]["points_reason"];
          thanks_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "points_ledger_class_quest_claim_id_fkey";
            columns: ["class_quest_claim_id"];
            isOneToOne: false;
            referencedRelation: "class_quest_claims";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_ledger_focus_session_id_fkey";
            columns: ["focus_session_id"];
            isOneToOne: false;
            referencedRelation: "focus_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_ledger_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_ledger_helpful_id_fkey";
            columns: ["helpful_id"];
            isOneToOne: false;
            referencedRelation: "comment_helpful";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_ledger_note_id_fkey";
            columns: ["note_id"];
            isOneToOne: false;
            referencedRelation: "notes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_ledger_quest_claim_id_fkey";
            columns: ["quest_claim_id"];
            isOneToOne: false;
            referencedRelation: "quest_claims";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_ledger_thanks_id_fkey";
            columns: ["thanks_id"];
            isOneToOne: false;
            referencedRelation: "note_thanks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_ledger_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      presence: {
        Row: {
          last_seen_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          last_seen_at?: string;
          user_id: string;
        };
        Update: {
          last_seen_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "presence_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          color_mode: string;
          color_theme: string;
          created_at: string;
          first_name: string | null;
          flame_item: string | null;
          focus_visibility: Database["public"]["Enums"]["focus_visibility"];
          frame_item: string | null;
          handle: string | null;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          color_mode?: string;
          color_theme?: string;
          created_at?: string;
          first_name?: string | null;
          flame_item?: string | null;
          focus_visibility?: Database["public"]["Enums"]["focus_visibility"];
          frame_item?: string | null;
          handle?: string | null;
          id: string;
        };
        Update: {
          avatar_url?: string | null;
          color_mode?: string;
          color_theme?: string;
          created_at?: string;
          first_name?: string | null;
          flame_item?: string | null;
          focus_visibility?: Database["public"]["Enums"]["focus_visibility"];
          frame_item?: string | null;
          handle?: string | null;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_flame_item_fkey";
            columns: ["flame_item"];
            isOneToOne: false;
            referencedRelation: "reward_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profiles_frame_item_fkey";
            columns: ["frame_item"];
            isOneToOne: false;
            referencedRelation: "reward_items";
            referencedColumns: ["id"];
          },
        ];
      };
      quest_claims: {
        Row: {
          created_at: string;
          day: string;
          id: string;
          quest_key: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          day: string;
          id?: string;
          quest_key: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          day?: string;
          id?: string;
          quest_key?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "quest_claims_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      reactions: {
        Row: {
          comment_id: string | null;
          created_at: string;
          emoji: string;
          group_id: string;
          id: string;
          message_id: string | null;
          note_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          comment_id?: string | null;
          created_at?: string;
          emoji: string;
          group_id: string;
          id?: string;
          message_id?: string | null;
          note_id?: string | null;
          user_id: string;
        };
        Update: {
          comment_id?: string | null;
          created_at?: string;
          emoji?: string;
          group_id?: string;
          id?: string;
          message_id?: string | null;
          note_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reactions_comment_id_fkey";
            columns: ["comment_id"];
            isOneToOne: false;
            referencedRelation: "note_comments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reactions_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reactions_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "channel_messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reactions_note_id_fkey";
            columns: ["note_id"];
            isOneToOne: false;
            referencedRelation: "notes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reactions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      reward_items: {
        Row: {
          class_level: number | null;
          id: string;
          in_fold: boolean;
          kind: Database["public"]["Enums"]["reward_kind"];
          name: string;
          personal_level: number | null;
          position: number;
          rarity: string;
        };
        ComputedFields: never;
        Insert: {
          class_level?: number | null;
          id: string;
          in_fold?: boolean;
          kind: Database["public"]["Enums"]["reward_kind"];
          name: string;
          personal_level?: number | null;
          position?: number;
          rarity?: string;
        };
        Update: {
          class_level?: number | null;
          id?: string;
          in_fold?: boolean;
          kind?: Database["public"]["Enums"]["reward_kind"];
          name?: string;
          personal_level?: number | null;
          position?: number;
          rarity?: string;
        };
        Relationships: [];
      };
      sessions: {
        Row: {
          channel_id: string;
          created_at: string;
          created_by: string | null;
          group_id: string;
          id: string;
          session_date: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          channel_id: string;
          created_at?: string;
          created_by?: string | null;
          group_id: string;
          id?: string;
          session_date: string;
          title: string;
        };
        Update: {
          channel_id?: string;
          created_at?: string;
          created_by?: string | null;
          group_id?: string;
          id?: string;
          session_date?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sessions_channel_id_fkey";
            columns: ["channel_id"];
            isOneToOne: false;
            referencedRelation: "channels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sessions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sessions_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      streak_freeze_days: {
        Row: {
          day: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          user_id: string;
        };
        Update: {
          day?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "streak_freeze_days_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_blocks: {
        Row: {
          blocked_id: string;
          blocker_id: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_id: string;
          blocker_id: string;
          created_at?: string;
        };
        Update: {
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey";
            columns: ["blocked_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey";
            columns: ["blocker_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_items: {
        Row: {
          item_id: string;
          obtained_at: string;
          source: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          item_id: string;
          obtained_at?: string;
          source: string;
          user_id: string;
        };
        Update: {
          item_id?: string;
          obtained_at?: string;
          source?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_items_item_id_fkey";
            columns: ["item_id"];
            isOneToOne: false;
            referencedRelation: "reward_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_items_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_note_comment: {
        Args: { p_body: string; p_note_id: string; p_reply_to?: string };
        Returns: string;
      };
      ai_questions_left: { Args: { p_daily_limit: number }; Returns: number };
      block_user: { Args: { p_user_id: string }; Returns: undefined };
      claim_class_quest: {
        Args: { p_group_id: string };
        Returns: {
          item_id: string;
          kind: string;
          level_after: number;
          level_before: number;
          xp_gained: number;
        }[];
      };
      claim_course_generation: {
        Args: { p_force?: boolean; p_session_id: string };
        Returns: boolean;
      };
      claim_daily_quest: {
        Args: { p_key: string };
        Returns: {
          item_id: string;
          kind: string;
          level_after: number;
          level_before: number;
          xp_gained: number;
        }[];
      };
      claim_transcription: { Args: { p_note_id: string }; Returns: boolean };
      class_decor: {
        Args: { p_group_id: string };
        Returns: {
          banner: string;
          level: number;
          texture: string;
          theme: string;
        }[];
      };
      class_progress: {
        Args: { p_group_id: string };
        Returns: {
          level: number;
          level_next: number;
          level_start: number;
          members: number;
          quest_claimed: boolean;
          quest_progress: number;
          quest_target: number;
          xp: number;
        }[];
      };
      class_rewards: {
        Args: { p_group_id: string };
        Returns: {
          class_level: number;
          item_id: string;
          kind: Database["public"]["Enums"]["reward_kind"];
          name: string;
          rarity: string;
          unlocked: boolean;
        }[];
      };
      class_streaks: {
        Args: { p_group_id: string };
        Returns: {
          avatar_url: string;
          first_name: string;
          flame_item: string;
          frame_item: string;
          streak: number;
          user_id: string;
        }[];
      };
      consume_ai_question: {
        Args: {
          p_anonymous: boolean;
          p_content: string;
          p_daily_limit: number;
          p_session_id: string;
          p_shared: boolean;
          p_thread_id?: string;
          p_user_id: string;
        };
        Returns: {
          message_id: string;
          thread_id: string;
        }[];
      };
      consume_ai_usage: {
        Args: {
          p_daily_limit: number;
          p_kind: Database["public"]["Enums"]["ai_usage_kind"];
          p_user_id: string;
        };
        Returns: boolean;
      };
      count_unread_activity: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      create_group: {
        Args: {
          p_establishment_city?: string;
          p_establishment_id?: string;
          p_establishment_name?: string;
          p_name: string;
        };
        Returns: string;
      };
      delete_channel_message: {
        Args: { p_message_id: string };
        Returns: undefined;
      };
      delete_note_comment: {
        Args: { p_comment_id: string };
        Returns: undefined;
      };
      equip_item: {
        Args: {
          p_item_id?: string;
          p_kind: Database["public"]["Enums"]["reward_kind"];
        };
        Returns: undefined;
      };
      find_profile_by_handle: {
        Args: { p_handle: string };
        Returns: {
          avatar_path: string;
          first_name: string;
          handle: string;
          relation: string;
          user_id: string;
        }[];
      };
      focus_heartbeat: {
        Args: { p_session_id: string };
        Returns: {
          active: boolean;
          validated_seconds: number;
        }[];
      };
      focus_start: {
        Args: { p_channel_id?: string; p_group_id: string };
        Returns: {
          id: string;
          started_at: string;
        }[];
      };
      focus_stop: {
        Args: { p_ended_at?: string; p_session_id: string };
        Returns: {
          validated_seconds: number;
        }[];
      };
      fork_thread: { Args: { p_thread_id: string }; Returns: string };
      get_thread_messages: {
        Args: { p_thread_id: string };
        Returns: {
          content: string;
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["ai_role"];
        }[];
      };
      group_focus_today: { Args: { p_group_id: string }; Returns: number };
      insert_ai_course: {
        Args: {
          p_model: string;
          p_note_ids: string[];
          p_payload: Json;
          p_session_id: string;
        };
        Returns: number;
      };
      join_channel_chat: { Args: { p_channel_id: string }; Returns: undefined };
      join_group: { Args: { p_kind: string; p_value: string }; Returns: string };
      leave_channel_chat: { Args: { p_channel_id: string }; Returns: undefined };
      list_channel_chat_members: {
        Args: { p_channel_id: string };
        Returns: {
          avatar_url: string;
          first_name: string;
          is_me: boolean;
        }[];
      };
      list_channel_messages: {
        Args: { p_before?: string; p_channel_id: string; p_limit?: number };
        Returns: {
          author_avatar: string;
          author_name: string;
          body: string;
          can_delete: boolean;
          created_at: string;
          id: string;
          is_mine: boolean;
        }[];
      };
      list_channel_status: {
        Args: { p_group_id: string };
        Returns: {
          channel_id: string;
          chat_members: number;
          has_new: boolean;
          joined: boolean;
          muted: boolean;
          unread_messages: number;
        }[];
      };
      list_class_activity: {
        Args: { p_limit?: number };
        Returns: {
          actor_avatar: string;
          actor_id: string;
          actor_name: string;
          channel_id: string;
          channel_name: string;
          created_at: string;
          group_id: string;
          group_name: string;
          kind: string;
          session_id: string;
          session_title: string;
          title: string;
        }[];
      };
      list_establishment_groups: {
        Args: { p_establishment_id: string };
        Returns: {
          id: string;
          is_member: boolean;
          member_count: number;
          name: string;
        }[];
      };
      list_group_notes: {
        Args: { p_group_id: string; p_session_id?: string };
        Returns: {
          ai_title: string;
          anonymous: boolean;
          author_avatar: string;
          author_name: string;
          can_delete: boolean;
          comment_count: number;
          content_kind: Database["public"]["Enums"]["note_content_kind"];
          created_at: string;
          id: string;
          is_mine: boolean;
          is_teacher_doc: boolean;
          page_count: number;
          session_id: string;
          source: Database["public"]["Enums"]["note_source"];
          status: Database["public"]["Enums"]["transcription_status"];
          storage_paths: string[];
          student_context: string;
          text_content: string;
          thanked_by_me: boolean;
          thanks_count: number;
          title: string;
        }[];
      };
      list_my_activity: {
        Args: { p_limit?: number };
        Returns: {
          actor_anonymous: boolean;
          actor_avatar: string;
          actor_name: string;
          channel_id: string;
          channel_name: string;
          created_at: string;
          excerpt: string;
          group_id: string;
          id: string;
          is_read: boolean;
          kind: Database["public"]["Enums"]["activity_kind"];
          note_id: string;
          note_title: string;
          session_title: string;
        }[];
      };
      list_my_friends: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          first_name: string;
          handle: string;
          since: string;
          status: string;
          user_id: string;
        }[];
      };
      list_note_comments: {
        Args: { p_note_id: string };
        Returns: {
          author_anonymous: boolean;
          author_avatar: string;
          author_name: string;
          body: string;
          can_delete: boolean;
          created_at: string;
          helped_me: boolean;
          id: string;
          is_mine: boolean;
          is_note_author: boolean;
          parent_id: string;
          reply_to_anonymous: boolean;
          reply_to_name: string;
        }[];
      };
      list_people_in_focus: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          channel_name: string;
          first_name: string;
          group_name: string;
          is_friend: boolean;
          started_at: string;
          user_id: string;
        }[];
      };
      list_people_online: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          first_name: string;
          in_focus: boolean;
          is_friend: boolean;
          user_id: string;
        }[];
      };
      list_reactions: {
        Args: { p_ids: string[]; p_kind: string };
        Returns: {
          emoji: string;
          mine: boolean;
          target_id: string;
          total: number;
        }[];
      };
      list_session_threads: {
        Args: { p_session_id: string; p_words?: string[] };
        Returns: {
          anonymous: boolean;
          author_name: string;
          first_question: string;
          forked: boolean;
          hidden: boolean;
          id: string;
          is_mine: boolean;
          last_activity_at: string;
          matches: number;
          question_count: number;
          shared: boolean;
          title: string;
          useful_by_me: boolean;
          useful_count: number;
        }[];
      };
      mark_activity_read: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      mark_channel_seen: {
        Args: { p_channel_id: string; p_chat: boolean };
        Returns: undefined;
      };
      mark_comment_helpful: {
        Args: { p_comment_id: string };
        Returns: undefined;
      };
      merge_sessions: {
        Args: { p_source: string; p_target: string };
        Returns: undefined;
      };
      my_badges: {
        Args: Record<PropertyKey, never>;
        Returns: {
          badge_key: string;
          progress: number;
          target: number;
        }[];
      };
      my_daily_quests: {
        Args: Record<PropertyKey, never>;
        Returns: {
          claimed: boolean;
          progress: number;
          quest_key: string;
          target: number;
        }[];
      };
      my_duo_streaks: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_url: string;
          first_name: string;
          streak: number;
          user_id: string;
        }[];
      };
      my_items: {
        Args: Record<PropertyKey, never>;
        Returns: {
          class_level: number;
          item_id: string;
          kind: Database["public"]["Enums"]["reward_kind"];
          name: string;
          owned: boolean;
          personal_level: number;
          rarity: string;
          source: string;
        }[];
      };
      my_points_total: { Args: Record<PropertyKey, never>; Returns: number };
      my_progress: {
        Args: Record<PropertyKey, never>;
        Returns: {
          best_streak: number;
          flame_item: string;
          frame_item: string;
          freezes: number;
          level: number;
          level_next: number;
          level_start: number;
          streak: number;
          today_active: boolean;
          xp: number;
        }[];
      };
      my_week: {
        Args: Record<PropertyKey, never>;
        Returns: {
          day: string;
          state: string;
        }[];
      };
      regenerate_invite: { Args: { p_group_id: string }; Returns: undefined };
      release_course_generation: {
        Args: { p_error?: string; p_session_id: string };
        Returns: undefined;
      };
      remove_friend: { Args: { p_user_id: string }; Returns: undefined };
      remove_member_avatar: {
        Args: { p_group_id: string; p_user_id: string };
        Returns: string;
      };
      remove_note_page: {
        Args: { p_note_id: string; p_page: number };
        Returns: string;
      };
      respond_friend_request: {
        Args: { p_accept: boolean; p_requester_id: string };
        Returns: undefined;
      };
      search_establishments: {
        Args: { p_query: string };
        Returns: {
          city: string;
          groups_count: number;
          id: string;
          name: string;
        }[];
      };
      send_channel_message: {
        Args: { p_body: string; p_channel_id: string };
        Returns: string;
      };
      send_friend_request: { Args: { p_user_id: string }; Returns: string };
      session_course_progress: {
        Args: { p_session_id: string };
        Returns: {
          generation_failed: boolean;
          latest_generated_at: string;
          latest_ready_at: string;
          latest_version: number;
          missing: number;
          pending_count: number;
          ready_count: number;
          teacher_ready_count: number;
        }[];
      };
      set_channel_chat_muted: {
        Args: { p_channel_id: string; p_muted: boolean };
        Returns: undefined;
      };
      set_member_role: {
        Args: {
          p_group_id: string;
          p_role: Database["public"]["Enums"]["member_role"];
          p_user_id: string;
        };
        Returns: undefined;
      };
      set_reaction: {
        Args: { p_emoji: string; p_id: string; p_kind: string };
        Returns: undefined;
      };
      set_thread_hidden: {
        Args: { p_hidden: boolean; p_thread_id: string };
        Returns: undefined;
      };
      set_thread_visibility: {
        Args: { p_anonymous: boolean; p_shared: boolean; p_thread_id: string };
        Returns: undefined;
      };
      toggle_thread_useful: { Args: { p_thread_id: string }; Returns: boolean };
      top_contributors: {
        Args: { p_group_id: string };
        Returns: {
          first_name: string;
          points: number;
          rank: number;
          user_id: string;
        }[];
      };
      touch_presence: { Args: Record<PropertyKey, never>; Returns: undefined };
    };
    Enums: {
      activity_kind: "note_comment" | "comment_reply" | "comment_helpful";
      ai_role: "user" | "assistant";
      ai_usage_kind: "session_suggestion" | "text_reformat";
      focus_visibility: "class" | "groups" | "nobody" | "contacts";
      member_role: "admin" | "member";
      note_content_kind: "cours" | "exercice" | "brouillon" | "autre";
      note_source: "photo" | "pdf" | "text";
      points_reason:
        "note_ready" | "thanks_received" | "focus" | "helpful_received" | "quest" | "class_quest";
      reward_kind:
        "frame" | "flame" | "emoji" | "banner" | "texture" | "theme" | "emoji_pack" | "class_badge";
      transcription_status: "pending" | "ready" | "unreadable" | "failed";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      activity_kind: ["note_comment", "comment_reply", "comment_helpful"],
      ai_role: ["user", "assistant"],
      ai_usage_kind: ["session_suggestion", "text_reformat"],
      focus_visibility: ["class", "groups", "nobody", "contacts"],
      member_role: ["admin", "member"],
      note_content_kind: ["cours", "exercice", "brouillon", "autre"],
      note_source: ["photo", "pdf", "text"],
      points_reason: [
        "note_ready",
        "thanks_received",
        "focus",
        "helpful_received",
        "quest",
        "class_quest",
      ],
      reward_kind: [
        "frame",
        "flame",
        "emoji",
        "banner",
        "texture",
        "theme",
        "emoji_pack",
        "class_badge",
      ],
      transcription_status: ["pending", "ready", "unreadable", "failed"],
    },
  },
} as const;
