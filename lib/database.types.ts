export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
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
      agents: {
        Row: {
          active: boolean;
          created_at: string;
          customer_id: string;
          id: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          customer_id: string;
          id?: string;
          profile_id: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          customer_id?: string;
          id?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agents_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "agents_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      commissions: {
        Row: {
          amount_cents: number;
          created_at: string;
          id: string;
          job_id: string;
          kind: Database["public"]["Enums"]["commission_kind"];
          pct: number;
          settled_at: string | null;
          status: Database["public"]["Enums"]["commission_status"];
          trade_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          created_at?: string;
          id?: string;
          job_id: string;
          kind: Database["public"]["Enums"]["commission_kind"];
          pct: number;
          settled_at?: string | null;
          status?: Database["public"]["Enums"]["commission_status"];
          trade_id?: string | null;
        };
        Update: {
          amount_cents?: number;
          created_at?: string;
          id?: string;
          job_id?: string;
          kind?: Database["public"]["Enums"]["commission_kind"];
          pct?: number;
          settled_at?: string | null;
          status?: Database["public"]["Enums"]["commission_status"];
          trade_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "commissions_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "agent_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "commissions_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "commissions_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "trade_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "commissions_trade_id_fkey";
            columns: ["trade_id"];
            isOneToOne: false;
            referencedRelation: "trades";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: {
          agency_name: string | null;
          created_at: string;
          email: string | null;
          id: string;
          name: string;
          notes: string | null;
          phone: string | null;
          type: Database["public"]["Enums"]["customer_type"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          agency_name?: string | null;
          created_at?: string;
          email?: string | null;
          id?: string;
          name: string;
          notes?: string | null;
          phone?: string | null;
          type?: Database["public"]["Enums"]["customer_type"];
          updated_at?: string;
        };
        Update: {
          agency_name?: string | null;
          created_at?: string;
          email?: string | null;
          id?: string;
          name?: string;
          notes?: string | null;
          phone?: string | null;
          type?: Database["public"]["Enums"]["customer_type"];
          updated_at?: string;
        };
        Relationships: [];
      };
      inbound_emails: {
        Row: {
          confidence: number | null;
          created_at: string;
          error: string | null;
          from_address: string | null;
          id: string;
          job_id: string | null;
          parsed: Json | null;
          provider_id: string | null;
          raw: NonNullable<Json>;
          received_at: string;
          subject: string | null;
        };
        ComputedFields: never;
        Insert: {
          confidence?: number | null;
          created_at?: string;
          error?: string | null;
          from_address?: string | null;
          id?: string;
          job_id?: string | null;
          parsed?: Json | null;
          provider_id?: string | null;
          raw?: NonNullable<Json>;
          received_at?: string;
          subject?: string | null;
        };
        Update: {
          confidence?: number | null;
          created_at?: string;
          error?: string | null;
          from_address?: string | null;
          id?: string;
          job_id?: string | null;
          parsed?: Json | null;
          provider_id?: string | null;
          raw?: NonNullable<Json>;
          received_at?: string;
          subject?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "inbound_emails_job_fk";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "agent_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inbound_emails_job_fk";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inbound_emails_job_fk";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "trade_job_view";
            referencedColumns: ["id"];
          },
        ];
      };
      integration_tokens: {
        Row: {
          provider: string;
          tenant_id: string | null;
          token_set: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          provider: string;
          tenant_id?: string | null;
          token_set: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          provider?: string;
          tenant_id?: string | null;
          token_set?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [];
      };
      invoices: {
        Row: {
          amount_cents: number;
          created_at: string;
          error: string | null;
          external_id: string | null;
          external_number: string | null;
          id: string;
          job_id: string;
          paid_at: string | null;
          provider: Database["public"]["Enums"]["invoice_provider"];
          sent_at: string | null;
          status: Database["public"]["Enums"]["invoice_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          created_at?: string;
          error?: string | null;
          external_id?: string | null;
          external_number?: string | null;
          id?: string;
          job_id: string;
          paid_at?: string | null;
          provider?: Database["public"]["Enums"]["invoice_provider"];
          sent_at?: string | null;
          status?: Database["public"]["Enums"]["invoice_status"];
          updated_at?: string;
        };
        Update: {
          amount_cents?: number;
          created_at?: string;
          error?: string | null;
          external_id?: string | null;
          external_number?: string | null;
          id?: string;
          job_id?: string;
          paid_at?: string | null;
          provider?: Database["public"]["Enums"]["invoice_provider"];
          sent_at?: string | null;
          status?: Database["public"]["Enums"]["invoice_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: true;
            referencedRelation: "agent_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: true;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: true;
            referencedRelation: "trade_job_view";
            referencedColumns: ["id"];
          },
        ];
      };
      job_financials: {
        Row: {
          commission_pct: number;
          customer_price_cents: number | null;
          job_id: string;
          updated_at: string;
          upsell_share_pct: number;
        };
        ComputedFields: never;
        Insert: {
          commission_pct?: number;
          customer_price_cents?: number | null;
          job_id: string;
          updated_at?: string;
          upsell_share_pct?: number;
        };
        Update: {
          commission_pct?: number;
          customer_price_cents?: number | null;
          job_id?: string;
          updated_at?: string;
          upsell_share_pct?: number;
        };
        Relationships: [
          {
            foreignKeyName: "job_financials_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: true;
            referencedRelation: "agent_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_financials_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: true;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_financials_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: true;
            referencedRelation: "trade_job_view";
            referencedColumns: ["id"];
          },
        ];
      };
      job_notes: {
        Row: {
          author_id: string | null;
          body: string;
          created_at: string;
          id: string;
          job_id: string;
          kind: Database["public"]["Enums"]["note_kind"];
          resolved_at: string | null;
          resolved_by: string | null;
          upsell_job_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body: string;
          created_at?: string;
          id?: string;
          job_id: string;
          kind?: Database["public"]["Enums"]["note_kind"];
          resolved_at?: string | null;
          resolved_by?: string | null;
          upsell_job_id?: string | null;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          created_at?: string;
          id?: string;
          job_id?: string;
          kind?: Database["public"]["Enums"]["note_kind"];
          resolved_at?: string | null;
          resolved_by?: string | null;
          upsell_job_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "job_notes_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_notes_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "agent_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_notes_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_notes_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "trade_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_notes_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_notes_upsell_job_id_fkey";
            columns: ["upsell_job_id"];
            isOneToOne: false;
            referencedRelation: "agent_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_notes_upsell_job_id_fkey";
            columns: ["upsell_job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_notes_upsell_job_id_fkey";
            columns: ["upsell_job_id"];
            isOneToOne: false;
            referencedRelation: "trade_job_view";
            referencedColumns: ["id"];
          },
        ];
      };
      job_offers: {
        Row: {
          id: string;
          job_id: string;
          offered_at: string;
          quote_cents: number | null;
          quote_note: string | null;
          responded_at: string | null;
          status: Database["public"]["Enums"]["offer_status"];
          trade_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          job_id: string;
          offered_at?: string;
          quote_cents?: number | null;
          quote_note?: string | null;
          responded_at?: string | null;
          status?: Database["public"]["Enums"]["offer_status"];
          trade_id: string;
        };
        Update: {
          id?: string;
          job_id?: string;
          offered_at?: string;
          quote_cents?: number | null;
          quote_note?: string | null;
          responded_at?: string | null;
          status?: Database["public"]["Enums"]["offer_status"];
          trade_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "job_offers_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "agent_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_offers_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_offers_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "trade_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_offers_trade_id_fkey";
            columns: ["trade_id"];
            isOneToOne: false;
            referencedRelation: "trades";
            referencedColumns: ["id"];
          },
        ];
      };
      job_photos: {
        Row: {
          created_at: string;
          id: string;
          job_id: string;
          kind: Database["public"]["Enums"]["photo_kind"];
          storage_path: string;
          uploaded_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          job_id: string;
          kind: Database["public"]["Enums"]["photo_kind"];
          storage_path: string;
          uploaded_by?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          job_id?: string;
          kind?: Database["public"]["Enums"]["photo_kind"];
          storage_path?: string;
          uploaded_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "job_photos_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "agent_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_photos_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_photos_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "trade_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_photos_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      job_reviews: {
        Row: {
          comment: string | null;
          created_at: string;
          followed_up_at: string | null;
          followed_up_by: string | null;
          id: string;
          job_id: string;
          rating: number;
          requested_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          comment?: string | null;
          created_at?: string;
          followed_up_at?: string | null;
          followed_up_by?: string | null;
          id?: string;
          job_id: string;
          rating: number;
          requested_at?: string | null;
        };
        Update: {
          comment?: string | null;
          created_at?: string;
          followed_up_at?: string | null;
          followed_up_by?: string | null;
          id?: string;
          job_id?: string;
          rating?: number;
          requested_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "job_reviews_followed_up_by_fkey";
            columns: ["followed_up_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_reviews_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: true;
            referencedRelation: "agent_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_reviews_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: true;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_reviews_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: true;
            referencedRelation: "trade_job_view";
            referencedColumns: ["id"];
          },
        ];
      };
      jobs: {
        Row: {
          accepted_at: string | null;
          address: string;
          approved_at: string | null;
          assigned_trade_id: string | null;
          attention_at: string | null;
          attention_reason: string | null;
          cancel_reason: string | null;
          cancelled_at: string | null;
          category: string | null;
          created_at: string;
          created_by: string | null;
          customer_id: string | null;
          description: string;
          done_at: string | null;
          found_by_trade_id: string | null;
          id: string;
          inbound_email_id: string | null;
          offered_at: string | null;
          paid_at: string | null;
          parent_job_id: string | null;
          ref: number;
          review_requested_at: string | null;
          scheduled_at: string | null;
          scheduled_end: string | null;
          scheduled_start: string | null;
          source: Database["public"]["Enums"]["job_source"];
          started_at: string | null;
          status: Database["public"]["Enums"]["job_status"];
          suburb: string | null;
          trade_quote_cents: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          address: string;
          approved_at?: string | null;
          assigned_trade_id?: string | null;
          attention_at?: string | null;
          attention_reason?: string | null;
          cancel_reason?: string | null;
          cancelled_at?: string | null;
          category?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          description?: string;
          done_at?: string | null;
          found_by_trade_id?: string | null;
          id?: string;
          inbound_email_id?: string | null;
          offered_at?: string | null;
          paid_at?: string | null;
          parent_job_id?: string | null;
          ref?: number;
          review_requested_at?: string | null;
          scheduled_at?: string | null;
          scheduled_end?: string | null;
          scheduled_start?: string | null;
          source?: Database["public"]["Enums"]["job_source"];
          started_at?: string | null;
          status?: Database["public"]["Enums"]["job_status"];
          suburb?: string | null;
          trade_quote_cents?: number | null;
          updated_at?: string;
        };
        Update: {
          accepted_at?: string | null;
          address?: string;
          approved_at?: string | null;
          assigned_trade_id?: string | null;
          attention_at?: string | null;
          attention_reason?: string | null;
          cancel_reason?: string | null;
          cancelled_at?: string | null;
          category?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          description?: string;
          done_at?: string | null;
          found_by_trade_id?: string | null;
          id?: string;
          inbound_email_id?: string | null;
          offered_at?: string | null;
          paid_at?: string | null;
          parent_job_id?: string | null;
          ref?: number;
          review_requested_at?: string | null;
          scheduled_at?: string | null;
          scheduled_end?: string | null;
          scheduled_start?: string | null;
          source?: Database["public"]["Enums"]["job_source"];
          started_at?: string | null;
          status?: Database["public"]["Enums"]["job_status"];
          suburb?: string | null;
          trade_quote_cents?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "jobs_assigned_trade_id_fkey";
            columns: ["assigned_trade_id"];
            isOneToOne: false;
            referencedRelation: "trades";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_category_fkey";
            columns: ["category"];
            isOneToOne: false;
            referencedRelation: "trade_categories";
            referencedColumns: ["slug"];
          },
          {
            foreignKeyName: "jobs_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_found_by_trade_id_fkey";
            columns: ["found_by_trade_id"];
            isOneToOne: false;
            referencedRelation: "trades";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_inbound_email_id_fkey";
            columns: ["inbound_email_id"];
            isOneToOne: false;
            referencedRelation: "inbound_emails";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_parent_job_id_fkey";
            columns: ["parent_job_id"];
            isOneToOne: false;
            referencedRelation: "agent_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_parent_job_id_fkey";
            columns: ["parent_job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_parent_job_id_fkey";
            columns: ["parent_job_id"];
            isOneToOne: false;
            referencedRelation: "trade_job_view";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string | null;
          full_name: string | null;
          id: string;
          phone: string | null;
          role: Database["public"]["Enums"]["user_role"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id: string;
          phone?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id?: string;
          phone?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          updated_at?: string;
        };
        Relationships: [];
      };
      time_options: {
        Row: {
          created_at: string;
          ends_at: string;
          id: string;
          job_id: string;
          proposed_by: Database["public"]["Enums"]["time_proposer"];
          selected: boolean;
          starts_at: string;
          _lock_in_time: undefined | null;
        };
        ComputedFields: "_lock_in_time";
        Insert: {
          created_at?: string;
          ends_at: string;
          id?: string;
          job_id: string;
          proposed_by: Database["public"]["Enums"]["time_proposer"];
          selected?: boolean;
          starts_at: string;
        };
        Update: {
          created_at?: string;
          ends_at?: string;
          id?: string;
          job_id?: string;
          proposed_by?: Database["public"]["Enums"]["time_proposer"];
          selected?: boolean;
          starts_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "time_options_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "agent_job_view";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "time_options_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "time_options_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "trade_job_view";
            referencedColumns: ["id"];
          },
        ];
      };
      trade_categories: {
        Row: {
          active: boolean;
          label: string;
          slug: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          label: string;
          slug: string;
          sort_order?: number;
        };
        Update: {
          active?: boolean;
          label?: string;
          slug?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      trades: {
        Row: {
          abn: string | null;
          active: boolean;
          business_name: string;
          categories: string[];
          created_at: string;
          id: string;
          insurance_expiry: string | null;
          licence_no: string | null;
          notes: string | null;
          phone: string | null;
          profile_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          abn?: string | null;
          active?: boolean;
          business_name: string;
          categories?: string[];
          created_at?: string;
          id?: string;
          insurance_expiry?: string | null;
          licence_no?: string | null;
          notes?: string | null;
          phone?: string | null;
          profile_id: string;
          updated_at?: string;
        };
        Update: {
          abn?: string | null;
          active?: boolean;
          business_name?: string;
          categories?: string[];
          created_at?: string;
          id?: string;
          insurance_expiry?: string | null;
          licence_no?: string | null;
          notes?: string | null;
          phone?: string | null;
          profile_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trades_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      agent_job_view: {
        Row: {
          address: string;
          category: string | null;
          created_at: string;
          description: string;
          id: string;
          price_cents: number | null;
          ref: number;
          scheduled_end: string | null;
          scheduled_start: string | null;
          status: string | null;
          suburb: string | null;
          trade_name: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "jobs_category_fkey";
            columns: ["category"];
            isOneToOne: false;
            referencedRelation: "trade_categories";
            referencedColumns: ["slug"];
          },
        ];
      };
      trade_job_view: {
        Row: {
          address: string;
          agreed_quote_cents: number | null;
          cancelled: boolean | null;
          category: string | null;
          created_at: string;
          customer_name: string | null;
          description: string;
          id: string;
          is_mine: boolean | null;
          my_quote_cents: number | null;
          my_quote_note: string | null;
          offer_id: string;
          offer_status: Database["public"]["Enums"]["offer_status"];
          offered_at: string;
          ref: number;
          responded_at: string | null;
          scheduled_end: string | null;
          scheduled_start: string | null;
          suburb: string | null;
          trade_status: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "jobs_category_fkey";
            columns: ["category"];
            isOneToOne: false;
            referencedRelation: "trade_categories";
            referencedColumns: ["slug"];
          },
        ];
      };
    };
    Functions: {
      _lock_in_time: {
        Args: {
          v_option: Omit<
            Database["public"]["Tables"]["time_options"]["Row"],
            Database["public"]["Tables"]["time_options"]["ComputedFields"]
          >;
        };
        Returns: undefined;
      };
      _lock_job: {
        Args: { p_job_id: string };
        Returns: {
          accepted_at: string | null;
          address: string;
          approved_at: string | null;
          assigned_trade_id: string | null;
          attention_at: string | null;
          attention_reason: string | null;
          cancel_reason: string | null;
          cancelled_at: string | null;
          category: string | null;
          created_at: string;
          created_by: string | null;
          customer_id: string | null;
          description: string;
          done_at: string | null;
          found_by_trade_id: string | null;
          id: string;
          inbound_email_id: string | null;
          offered_at: string | null;
          paid_at: string | null;
          parent_job_id: string | null;
          ref: number;
          review_requested_at: string | null;
          scheduled_at: string | null;
          scheduled_end: string | null;
          scheduled_start: string | null;
          source: Database["public"]["Enums"]["job_source"];
          started_at: string | null;
          status: Database["public"]["Enums"]["job_status"];
          suburb: string | null;
          trade_quote_cents: number | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "jobs";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      _require_owner: { Args: Record<PropertyKey, never>; Returns: undefined };
      _require_trade: { Args: Record<PropertyKey, never>; Returns: string };
      agent_owns_job: { Args: { p_job_id: string }; Returns: boolean };
      agent_submit_job: {
        Args: {
          p_address: string;
          p_category?: string;
          p_description: string;
          p_suburb: string;
        };
        Returns: string;
      };
      approve_job: { Args: { p_job_id: string }; Returns: string };
      cancel_job: {
        Args: { p_job_id: string; p_reason: string };
        Returns: undefined;
      };
      create_upsell_job: {
        Args: { p_category: string; p_description: string; p_note_id: string };
        Returns: string;
      };
      current_agent_customer_id: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      current_role_name: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["Enums"]["user_role"];
      };
      current_trade_id: { Args: Record<PropertyKey, never>; Returns: string };
      customer_offer_times: {
        Args: { p_job_id: string; p_windows: Json };
        Returns: number;
      };
      customer_pick_time: { Args: { p_option_id: string }; Returns: undefined };
      customer_rate_job: {
        Args: { p_comment: string; p_job_id: string; p_rating: number };
        Returns: undefined;
      };
      flag_problem: {
        Args: {
          p_body: string;
          p_job_id: string;
          p_kind: Database["public"]["Enums"]["note_kind"];
        };
        Returns: string;
      };
      flag_stale_offers: { Args: Record<PropertyKey, never>; Returns: number };
      follow_up_review: { Args: { p_review_id: string }; Returns: undefined };
      is_owner: { Args: Record<PropertyKey, never>; Returns: boolean };
      mark_job_done: { Args: { p_job_id: string }; Returns: undefined };
      mark_job_paid: { Args: { p_job_id: string }; Returns: undefined };
      offer_job: { Args: { p_job_id: string }; Returns: number };
      pick_winner: {
        Args: { p_customer_price_cents: number; p_offer_id: string };
        Returns: undefined;
      };
      reassign_job: {
        Args: { p_job_id: string; p_quote_cents: number; p_trade_id: string };
        Returns: undefined;
      };
      resolve_problem: { Args: { p_note_id: string }; Returns: undefined };
      respond_to_offer: {
        Args: {
          p_accept: boolean;
          p_note?: string;
          p_offer_id: string;
          p_quote_cents?: number;
        };
        Returns: undefined;
      };
      start_job: { Args: { p_job_id: string }; Returns: undefined };
      system_mark_job_paid: { Args: { p_job_id: string }; Returns: boolean };
      trade_is_assigned: { Args: { p_job_id: string }; Returns: boolean };
      trade_pick_time: { Args: { p_option_id: string }; Returns: undefined };
      trade_propose_times: {
        Args: { p_job_id: string; p_windows: Json };
        Returns: number;
      };
      trade_was_offered: { Args: { p_job_id: string }; Returns: boolean };
      try_uuid: { Args: { p: string }; Returns: string };
    };
    Enums: {
      commission_kind: "referral" | "upsell_share";
      commission_status: "pending" | "due" | "settled" | "void";
      customer_type: "homeowner" | "agency";
      invoice_provider: "manual" | "xero";
      invoice_status: "draft" | "sent" | "paid" | "void";
      job_source: "manual" | "email" | "agent" | "upsell";
      job_status:
        | "new"
        | "offered"
        | "quoted"
        | "accepted"
        | "scheduled"
        | "in_progress"
        | "done"
        | "invoiced"
        | "paid"
        | "cancelled";
      note_kind: "note" | "upsell" | "cant_complete" | "return_visit";
      offer_status: "offered" | "accepted" | "declined" | "won" | "lost";
      photo_kind: "lead" | "before" | "after";
      time_proposer: "customer" | "trade";
      user_role: "owner" | "trade" | "agent";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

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
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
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
      commission_kind: ["referral", "upsell_share"],
      commission_status: ["pending", "due", "settled", "void"],
      customer_type: ["homeowner", "agency"],
      invoice_provider: ["manual", "xero"],
      invoice_status: ["draft", "sent", "paid", "void"],
      job_source: ["manual", "email", "agent", "upsell"],
      job_status: [
        "new",
        "offered",
        "quoted",
        "accepted",
        "scheduled",
        "in_progress",
        "done",
        "invoiced",
        "paid",
        "cancelled",
      ],
      note_kind: ["note", "upsell", "cant_complete", "return_visit"],
      offer_status: ["offered", "accepted", "declined", "won", "lost"],
      photo_kind: ["lead", "before", "after"],
      time_proposer: ["customer", "trade"],
      user_role: ["owner", "trade", "agent"],
    },
  },
} as const;
