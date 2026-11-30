export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      account_transactions: {
        Row: {
          account_id: string
          credit: number
          debit: number
          description: string
          id: string
          occurred_at: string
          user_id: string
        }
        Insert: {
          account_id: string
          credit?: number
          debit?: number
          description: string
          id?: string
          occurred_at?: string
          user_id: string
        }
        Update: {
          account_id?: string
          credit?: number
          debit?: number
          description?: string
          id?: string
          occurred_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      accounts: {
        Row: {
          balance: number
          id: string
          is_open: boolean
          kind: string
          label: string
          sort: number
          user_id: string
        }
        Insert: {
          balance?: number
          id?: string
          is_open?: boolean
          kind: string
          label: string
          sort?: number
          user_id: string
        }
        Update: {
          balance?: number
          id?: string
          is_open?: boolean
          kind?: string
          label?: string
          sort?: number
          user_id?: string
        }
        Relationships: []
      }
      activity: {
        Row: {
          detail: string
          id: string
          occurred_at: string
          text: string
          user_id: string
        }
        Insert: {
          detail?: string
          id?: string
          occurred_at?: string
          text: string
          user_id: string
        }
        Update: {
          detail?: string
          id?: string
          occurred_at?: string
          text?: string
          user_id?: string
        }
        Relationships: []
      }
      agenda_destinations: {
        Row: {
          address: string
          id: string
          name: string
        }
        Insert: {
          address?: string
          id: string
          name: string
        }
        Update: {
          address?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      agenda_options: {
        Row: {
          kind: string
          label: string
          sort: number
        }
        Insert: {
          kind: string
          label: string
          sort?: number
        }
        Update: {
          kind?: string
          label?: string
          sort?: number
        }
        Relationships: []
      }
      agendas: {
        Row: {
          comments: string
          created_at: string
          destinations: Json
          end_at: string
          id: string
          logs: Json
          outbound: Json
          return_leg: Json
          start_at: string
          status: string
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          comments?: string
          created_at?: string
          destinations?: Json
          end_at: string
          id?: string
          logs?: Json
          outbound?: Json
          return_leg?: Json
          start_at: string
          status?: string
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          comments?: string
          created_at?: string
          destinations?: Json
          end_at?: string
          id?: string
          logs?: Json
          outbound?: Json
          return_leg?: Json
          start_at?: string
          status?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          created_at: string
          expires_at: string
          headline: string
          html: string
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          headline: string
          html?: string
          id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          headline?: string
          html?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      assessment_responses: {
        Row: {
          assessment_id: string
          id: string
          responses: Json
          submitted_at: string
          user_id: string
        }
        Insert: {
          assessment_id: string
          id?: string
          responses: Json
          submitted_at?: string
          user_id: string
        }
        Update: {
          assessment_id?: string
          id?: string
          responses?: Json
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_responses_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
        ]
      }
      assessments: {
        Row: {
          id: string
          questions: Json
          title: string
        }
        Insert: {
          id: string
          questions?: Json
          title: string
        }
        Update: {
          id?: string
          questions?: Json
          title?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          created_at: string
          id: number
          staff_id: string | null
          user_id: string
        }
        Insert: {
          action: string
          created_at?: string
          id?: never
          staff_id?: string | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: never
          staff_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      check_ins: {
        Row: {
          accuracy: number | null
          advisory_score: number | null
          advisory_status: string | null
          id: string
          lat: number
          lng: number
          match_score: number | null
          photo_path: string | null
          result: string
          taken_at: string
          user_id: string
        }
        Insert: {
          accuracy?: number | null
          advisory_score?: number | null
          advisory_status?: string | null
          id?: string
          lat: number
          lng: number
          match_score?: number | null
          photo_path?: string | null
          result?: string
          taken_at?: string
          user_id: string
        }
        Update: {
          accuracy?: number | null
          advisory_score?: number | null
          advisory_status?: string | null
          id?: string
          lat?: number
          lng?: number
          match_score?: number | null
          photo_path?: string | null
          result?: string
          taken_at?: string
          user_id?: string
        }
        Relationships: []
      }
      client_details: {
        Row: {
          address: string
          case_manager: string
          client_code: string
          counselor: string
          date_of_birth: string | null
          email: string
          emergency_name: string
          emergency_phone: string
          emergency_relation: string
          expected_end: string | null
          facility: string
          phone: string
          program_start: string | null
          user_id: string
        }
        Insert: {
          address?: string
          case_manager?: string
          client_code?: string
          counselor?: string
          date_of_birth?: string | null
          email?: string
          emergency_name?: string
          emergency_phone?: string
          emergency_relation?: string
          expected_end?: string | null
          facility?: string
          phone?: string
          program_start?: string | null
          user_id: string
        }
        Update: {
          address?: string
          case_manager?: string
          client_code?: string
          counselor?: string
          date_of_birth?: string | null
          email?: string
          emergency_name?: string
          emergency_phone?: string
          emergency_relation?: string
          expected_end?: string | null
          facility?: string
          phone?: string
          program_start?: string | null
          user_id?: string
        }
        Relationships: []
      }
      client_photos: {
        Row: {
          path: string
          updated_at: string
          user_id: string
        }
        Insert: {
          path: string
          updated_at?: string
          user_id: string
        }
        Update: {
          path?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      compliance_acceptances: {
        Row: {
          accepted_at: string
          id: string
          user_id: string
          version: string
        }
        Insert: {
          accepted_at?: string
          id?: string
          user_id: string
          version: string
        }
        Update: {
          accepted_at?: string
          id?: string
          user_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_acceptances_version_fkey"
            columns: ["version"]
            isOneToOne: false
            referencedRelation: "compliance_documents"
            referencedColumns: ["version"]
          },
        ]
      }
      compliance_documents: {
        Row: {
          body: string
          is_current: boolean
          published_at: string
          title: string
          version: string
        }
        Insert: {
          body: string
          is_current?: boolean
          published_at?: string
          title?: string
          version: string
        }
        Update: {
          body?: string
          is_current?: boolean
          published_at?: string
          title?: string
          version?: string
        }
        Relationships: []
      }
      contract_goals: {
        Row: {
          achieved_date: string | null
          contract_id: string
          description: string
          id: string
          target_date: string
          user_id: string
        }
        Insert: {
          achieved_date?: string | null
          contract_id: string
          description: string
          id?: string
          target_date: string
          user_id: string
        }
        Update: {
          achieved_date?: string | null
          contract_id?: string
          description?: string
          id?: string
          target_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_goals_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          assigned_on: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          assigned_on?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          assigned_on?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      enrollment_services: {
        Row: {
          due: number
          enrollment_id: string
          id: string
          name: string
          sort: number
          user_id: string
        }
        Insert: {
          due?: number
          enrollment_id: string
          id?: string
          name: string
          sort?: number
          user_id: string
        }
        Update: {
          due?: number
          enrollment_id?: string
          id?: string
          name?: string
          sort?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_services_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          id: string
          program: string
          sort: number
          user_id: string
        }
        Insert: {
          id?: string
          program: string
          sort?: number
          user_id: string
        }
        Update: {
          id?: string
          program?: string
          sort?: number
          user_id?: string
        }
        Relationships: []
      }
      goal_steps: {
        Row: {
          goal_id: string
          id: string
          sort: number
          status: string
          text: string
          user_id: string
        }
        Insert: {
          goal_id: string
          id?: string
          sort?: number
          status?: string
          text: string
          user_id: string
        }
        Update: {
          goal_id?: string
          id?: string
          sort?: number
          status?: string
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_steps_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "contract_goals"
            referencedColumns: ["id"]
          },
        ]
      }
      helpful_links: {
        Row: {
          category: string
          id: string
          name: string
          sort: number
          url: string
        }
        Insert: {
          category?: string
          id?: string
          name: string
          sort?: number
          url: string
        }
        Update: {
          category?: string
          id?: string
          name?: string
          sort?: number
          url?: string
        }
        Relationships: []
      }
      message_groups: {
        Row: {
          id: string
          name: string
          sort: number
        }
        Insert: {
          id: string
          name: string
          sort?: number
        }
        Update: {
          id?: string
          name?: string
          sort?: number
        }
        Relationships: []
      }
      messages: {
        Row: {
          author: string
          body: string
          created_at: string
          from_me: boolean
          group_id: string
          id: string
          read: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          author: string
          body: string
          created_at?: string
          from_me?: boolean
          group_id?: string
          id?: string
          read?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          author?: string
          body?: string
          created_at?: string
          from_me?: boolean
          group_id?: string
          id?: string
          read?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "message_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          address: string
          brand: string
          created_at: string
          exp: string
          id: string
          last4: string
          user_id: string
          zip: string
        }
        Insert: {
          address?: string
          brand: string
          created_at?: string
          exp: string
          id?: string
          last4: string
          user_id: string
          zip?: string
        }
        Update: {
          address?: string
          brand?: string
          created_at?: string
          exp?: string
          id?: string
          last4?: string
          user_id?: string
          zip?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          auth_code: string
          brand: string
          card_id: string | null
          fee: number
          id: string
          items: Json
          last4: string
          paid_at: string
          principal: number
          txn_id: string
          user_id: string
        }
        Insert: {
          auth_code?: string
          brand: string
          card_id?: string | null
          fee?: number
          id?: string
          items?: Json
          last4: string
          paid_at?: string
          principal: number
          txn_id?: string
          user_id: string
        }
        Update: {
          auth_code?: string
          brand?: string
          card_id?: string | null
          fee?: number
          id?: string
          items?: Json
          last4?: string
          paid_at?: string
          principal?: number
          txn_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      positive_incidents: {
        Row: {
          award: string
          created_at: string
          description: string
          id: string
          occurred_at: string
          points: number
          staff: string
          user_id: string
        }
        Insert: {
          award: string
          created_at?: string
          description?: string
          id?: string
          occurred_at?: string
          points?: number
          staff?: string
          user_id: string
        }
        Update: {
          award?: string
          created_at?: string
          description?: string
          id?: string
          occurred_at?: string
          points?: number
          staff?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          balance: number
          created_at: string
          display_name: string
          financials_type: string
          id: string
          phase: string
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          created_at?: string
          display_name?: string
          financials_type?: string
          id?: string
          phase?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          display_name?: string
          financials_type?: string
          id?: string
          phase?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reminders: {
        Row: {
          completed: boolean
          created_at: string
          due_at: string
          id: string
          modified_by: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed?: boolean
          created_at?: string
          due_at: string
          id?: string
          modified_by?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          due_at?: string
          id?: string
          modified_by?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      resources: {
        Row: {
          file_type: string
          folder: string
          id: string
          name: string
          size_label: string
          storage_path: string | null
        }
        Insert: {
          file_type?: string
          folder?: string
          id?: string
          name: string
          size_label?: string
          storage_path?: string | null
        }
        Update: {
          file_type?: string
          folder?: string
          id?: string
          name?: string
          size_label?: string
          storage_path?: string | null
        }
        Relationships: []
      }
      sanctions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          imposed_at: string
          scope: string
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          imposed_at: string
          scope: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          imposed_at?: string
          scope?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      survey_responses: {
        Row: {
          answers: Json
          submitted_at: string
          survey_id: string
          user_id: string
        }
        Insert: {
          answers: Json
          submitted_at?: string
          survey_id: string
          user_id: string
        }
        Update: {
          answers?: Json
          submitted_at?: string
          survey_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "survey_responses_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      surveys: {
        Row: {
          due_date: string | null
          fields: Json
          id: string
          title: string
        }
        Insert: {
          due_date?: string | null
          fields?: Json
          id: string
          title: string
        }
        Update: {
          due_date?: string | null
          fields?: Json
          id?: string
          title?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          appearance: Json
          marketing: Json
          nicknames: Json
          payments: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          appearance?: Json
          marketing?: Json
          nicknames?: Json
          payments?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          appearance?: Json
          marketing?: Json
          nicknames?: Json
          payments?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      seed_demo_data: { Args: { p_user: string }; Returns: undefined }
      seed_extra_demo_data: { Args: { p_user: string }; Returns: undefined }
      seed_message_groups: { Args: { p_user: string }; Returns: undefined }
      seed_more_demo_data: { Args: { p_user: string }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
