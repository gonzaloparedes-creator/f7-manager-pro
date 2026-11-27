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
    PostgrestVersion: "14.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      accessory_presets: {
        Row: {
          company_id: string
          created_at: string
          id: string
          label: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          label: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          label?: string
        }
        Relationships: []
      }
      branches: {
        Row: {
          address: string | null
          company_id: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          company_id: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "branches_company_fk"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_closings: {
        Row: {
          branch_id: string | null
          breakdown: Json
          closed_by: string | null
          closing_date: string
          company_id: string
          counted_cash: number
          counted_virtual: number | null
          created_at: string
          difference: number
          difference_virtual: number | null
          expected_cash: number
          expected_virtual: number | null
          id: string
          notes: string | null
        }
        Insert: {
          branch_id?: string | null
          breakdown?: Json
          closed_by?: string | null
          closing_date: string
          company_id: string
          counted_cash: number
          counted_virtual?: number | null
          created_at?: string
          difference: number
          difference_virtual?: number | null
          expected_cash?: number
          expected_virtual?: number | null
          id?: string
          notes?: string | null
        }
        Update: {
          branch_id?: string | null
          breakdown?: Json
          closed_by?: string | null
          closing_date?: string
          company_id?: string
          counted_cash?: number
          counted_virtual?: number | null
          created_at?: string
          difference?: number
          difference_virtual?: number | null
          expected_cash?: number
          expected_virtual?: number | null
          id?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cash_closings_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_closings_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_closings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_openings: {
        Row: {
          branch_id: string | null
          company_id: string
          created_at: string
          id: string
          notes: string | null
          opened_by: string | null
          opening_cash: number
          opening_date: string
          opening_virtual: number
        }
        Insert: {
          branch_id?: string | null
          company_id: string
          created_at?: string
          id?: string
          notes?: string | null
          opened_by?: string | null
          opening_cash?: number
          opening_date: string
          opening_virtual?: number
        }
        Update: {
          branch_id?: string | null
          company_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          opened_by?: string | null
          opening_cash?: number
          opening_date?: string
          opening_virtual?: number
        }
        Relationships: [
          {
            foreignKeyName: "cash_openings_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_openings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_openings_opened_by_fkey"
            columns: ["opened_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_presets: {
        Row: {
          company_id: string
          created_at: string
          id: string
          label: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          label: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          label?: string
        }
        Relationships: []
      }
      clients: {
        Row: {
          birth_date: string | null
          cedula: string | null
          company_id: string
          created_at: string
          id: string
          name: string
          notify_whatsapp: boolean
          phone: string | null
          technician_id: string
          updated_at: string
        }
        Insert: {
          birth_date?: string | null
          cedula?: string | null
          company_id: string
          created_at?: string
          id?: string
          name: string
          notify_whatsapp?: boolean
          phone?: string | null
          technician_id: string
          updated_at?: string
        }
        Update: {
          birth_date?: string | null
          cedula?: string | null
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          notify_whatsapp?: boolean
          phone?: string | null
          technician_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_company_fk"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          billing_cycle: string | null
          city: string | null
          commission_enabled: boolean
          country: string
          created_at: string
          currency: string
          department: string | null
          founder_cohort: boolean
          founder_cohort_at: string | null
          has_own_shop: boolean | null
          id: string
          is_active: boolean
          is_paying: boolean
          logo_url: string | null
          name: string
          order_seq: number
          plan_expires_at: string | null
          plan_paid_from: string | null
          plan_type: string
          postsale_birthday_enabled: boolean
          postsale_review_enabled: boolean
          postsale_warranty_enabled: boolean
          previous_system: string | null
          referral_partner_id: string | null
          require_open_cash: boolean
          review_url: string | null
          service_terms_template: string | null
          staff_can_close_caja: boolean
          staff_can_view_gastos: boolean
          staff_can_view_products: boolean
          staff_can_view_stock: boolean
          ticket_width_mm: number
          trial_ends_at: string | null
          updated_at: string
          use_device_classification: boolean
          use_device_type_presets: boolean
          virtual_cash_enabled: boolean
          weekly_repairs_estimate: string | null
          whatsapp_notify_prefs: Json
          whatsapp_queue_since: string
        }
        Insert: {
          billing_cycle?: string | null
          city?: string | null
          commission_enabled?: boolean
          country?: string
          created_at?: string
          currency?: string
          department?: string | null
          founder_cohort?: boolean
          founder_cohort_at?: string | null
          has_own_shop?: boolean | null
          id?: string
          is_active?: boolean
          is_paying?: boolean
          logo_url?: string | null
          name: string
          order_seq?: number
          plan_expires_at?: string | null
          plan_paid_from?: string | null
          plan_type?: string
          postsale_birthday_enabled?: boolean
          postsale_review_enabled?: boolean
          postsale_warranty_enabled?: boolean
          previous_system?: string | null
          referral_partner_id?: string | null
          require_open_cash?: boolean
          review_url?: string | null
          service_terms_template?: string | null
          staff_can_close_caja?: boolean
          staff_can_view_gastos?: boolean
          staff_can_view_products?: boolean
          staff_can_view_stock?: boolean
          ticket_width_mm?: number
          trial_ends_at?: string | null
          updated_at?: string
          use_device_classification?: boolean
          use_device_type_presets?: boolean
          virtual_cash_enabled?: boolean
          weekly_repairs_estimate?: string | null
          whatsapp_notify_prefs?: Json
          whatsapp_queue_since?: string
        }
        Update: {
          billing_cycle?: string | null
          city?: string | null
          commission_enabled?: boolean
          country?: string
          created_at?: string
          currency?: string
          department?: string | null
          founder_cohort?: boolean
          founder_cohort_at?: string | null
          has_own_shop?: boolean | null
          id?: string
          is_active?: boolean
          is_paying?: boolean
          logo_url?: string | null
          name?: string
          order_seq?: number
          plan_expires_at?: string | null
          plan_paid_from?: string | null
          plan_type?: string
          postsale_birthday_enabled?: boolean
          postsale_review_enabled?: boolean
          postsale_warranty_enabled?: boolean
          previous_system?: string | null
          referral_partner_id?: string | null
          require_open_cash?: boolean
          review_url?: string | null
          service_terms_template?: string | null
          staff_can_close_caja?: boolean
          staff_can_view_gastos?: boolean
          staff_can_view_products?: boolean
          staff_can_view_stock?: boolean
          ticket_width_mm?: number
          trial_ends_at?: string | null
          updated_at?: string
          use_device_classification?: boolean
          use_device_type_presets?: boolean
          virtual_cash_enabled?: boolean
          weekly_repairs_estimate?: string | null
          whatsapp_notify_prefs?: Json
          whatsapp_queue_since?: string
        }
        Relationships: [
          {
            foreignKeyName: "companies_referral_partner_id_fkey"
            columns: ["referral_partner_id"]
            isOneToOne: false
            referencedRelation: "referral_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      company_contact_log: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          message: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          message?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_contact_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_message_log: {
        Row: {
          action: string
          client_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          event_key: string
          id: string
          message: string | null
          order_id: string | null
          phone: string | null
        }
        Insert: {
          action: string
          client_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          event_key: string
          id?: string
          message?: string | null
          order_id?: string | null
          phone?: string | null
        }
        Update: {
          action?: string
          client_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          event_key?: string
          id?: string
          message?: string | null
          order_id?: string | null
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_message_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_message_log_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_message_log_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      device_type_presets: {
        Row: {
          company_id: string
          created_at: string
          id: string
          label: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          label: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          label?: string
        }
        Relationships: []
      }
      expense_categories: {
        Row: {
          company_id: string
          created_at: string
          id: string
          label: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          label: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          label?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_categories_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_payments: {
        Row: {
          amount: number
          branch_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          expense_id: string
          id: string
          payment_method: string | null
        }
        Insert: {
          amount: number
          branch_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          expense_id: string
          id?: string
          payment_method?: string | null
        }
        Update: {
          amount?: number
          branch_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          expense_id?: string
          id?: string
          payment_method?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_payments_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_payments_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          amount_paid: number
          branch_id: string | null
          category: string
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          expense_date: string
          id: string
          installments_paid: number
          installments_total: number | null
          notes: string | null
          payment_type: string
          recurring_expense_id: string | null
        }
        Insert: {
          amount: number
          amount_paid?: number
          branch_id?: string | null
          category: string
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          expense_date?: string
          id?: string
          installments_paid?: number
          installments_total?: number | null
          notes?: string | null
          payment_type: string
          recurring_expense_id?: string | null
        }
        Update: {
          amount?: number
          amount_paid?: number
          branch_id?: string | null
          category?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          expense_date?: string
          id?: string
          installments_paid?: number
          installments_total?: number | null
          notes?: string | null
          payment_type?: string
          recurring_expense_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_recurring_expense_fkey"
            columns: ["recurring_expense_id", "company_id"]
            isOneToOne: false
            referencedRelation: "recurring_expenses"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      inventory_categories: {
        Row: {
          company_id: string
          created_at: string
          id: string
          name: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_categories_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          branch_id: string | null
          category_id: string | null
          company_id: string
          cost_price: number
          created_at: string
          created_by: string | null
          id: string
          image_url: string | null
          imei: string | null
          is_device: boolean
          is_for_repair: boolean
          is_for_sale: boolean
          min_stock_alert: number
          name: string
          notes: string | null
          purchase_cost: number
          repair_cost: number
          repair_details: string | null
          selling_price: number
          stock: number
          subcategory_id: string | null
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          category_id?: string | null
          company_id: string
          cost_price?: number
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string | null
          imei?: string | null
          is_device?: boolean
          is_for_repair?: boolean
          is_for_sale?: boolean
          min_stock_alert?: number
          name: string
          notes?: string | null
          purchase_cost?: number
          repair_cost?: number
          repair_details?: string | null
          selling_price?: number
          stock?: number
          subcategory_id?: string | null
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          category_id?: string | null
          company_id?: string
          cost_price?: number
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string | null
          imei?: string | null
          is_device?: boolean
          is_for_repair?: boolean
          is_for_sale?: boolean
          min_stock_alert?: number
          name?: string
          notes?: string | null
          purchase_cost?: number
          repair_cost?: number
          repair_details?: string | null
          selling_price?: number
          stock?: number
          subcategory_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "inventory_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "inventory_subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_subcategories: {
        Row: {
          category_id: string
          company_id: string
          created_at: string
          id: string
          name: string
        }
        Insert: {
          category_id: string
          company_id: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          category_id?: string
          company_id?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_subcategories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "inventory_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_subcategories_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      marca_presets: {
        Row: {
          company_id: string
          created_at: string
          id: string
          label: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          label: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          label?: string
        }
        Relationships: []
      }
      modelo_presets: {
        Row: {
          company_id: string
          created_at: string
          id: string
          label: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          label: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          label?: string
        }
        Relationships: []
      }
      notification_send_log: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_send_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_parts: {
        Row: {
          category_name: string | null
          created_at: string
          created_by: string | null
          historical_cost: number
          historical_selling_price: number
          id: string
          inventory_item_id: string | null
          order_id: string
          part_details: string | null
          quantity: number
          subcategory_name: string | null
          supplier_name: string | null
        }
        Insert: {
          category_name?: string | null
          created_at?: string
          created_by?: string | null
          historical_cost?: number
          historical_selling_price?: number
          id?: string
          inventory_item_id?: string | null
          order_id: string
          part_details?: string | null
          quantity?: number
          subcategory_name?: string | null
          supplier_name?: string | null
        }
        Update: {
          category_name?: string | null
          created_at?: string
          created_by?: string | null
          historical_cost?: number
          historical_selling_price?: number
          id?: string
          inventory_item_id?: string | null
          order_id?: string
          part_details?: string | null
          quantity?: number
          subcategory_name?: string | null
          supplier_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_parts_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_parts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_payments: {
        Row: {
          amount: number
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          order_id: string
          payment_method: string | null
        }
        Insert: {
          amount: number
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          order_id: string
          payment_method?: string | null
        }
        Update: {
          amount?: number
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          order_id?: string
          payment_method?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          created_at: string
          id: string
          image_urls: string[]
          is_internal: boolean
          note: string | null
          order_id: string
          status: string
          status_label: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          image_urls?: string[]
          is_internal?: boolean
          note?: string | null
          order_id: string
          status: string
          status_label?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          image_urls?: string[]
          is_internal?: boolean
          note?: string | null
          order_id?: string
          status?: string
          status_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_presets: {
        Row: {
          company_id: string
          created_at: string
          id: string
          is_locked: boolean
          key: string
          label: string
          message_template: string | null
          sort_order: number
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          is_locked?: boolean
          key: string
          label: string
          message_template?: string | null
          sort_order: number
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          is_locked?: boolean
          key?: string
          label?: string
          message_template?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      order_technical_notes: {
        Row: {
          created_at: string
          id: string
          note: string
          order_id: string
          technician_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          note: string
          order_id: string
          technician_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string
          order_id?: string
          technician_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_technical_notes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          accessories: string[]
          alternative_phone: string | null
          assigned_technician_id: string | null
          cargos_adicionales: Json
          checklist: Json
          client_id: string | null
          client_signature: string | null
          company_id: string
          created_at: string
          current_branch_id: string | null
          customer_name: string
          customer_phone: string
          delivered_at: string | null
          deposit_amount: number
          deposit_date: string | null
          deposit_payment_method: string | null
          device_pattern: number[] | null
          device_pin: string | null
          device_type: string
          estimated_delivery_date: string | null
          final_payment_date: string | null
          financial_documents: Json
          has_case: boolean
          has_esim: boolean
          has_sd: boolean
          has_sim: boolean
          id: string
          imei: string | null
          interrupted_at: string | null
          interruption_reason: string | null
          marca: string | null
          modelo: string | null
          order_number: string
          original_quote_amount: number | null
          photos: string[]
          priority: string
          problem_description: string | null
          problem_other: string | null
          problems: string[]
          quote_amount: number
          quote_responded_at: string | null
          quote_response: string | null
          quote_response_note: string | null
          received_branch_id: string | null
          received_by_id: string | null
          secondary_contact_name: string | null
          secondary_phone: string | null
          senia_amount: number
          status: string
          status_changed_at: string
          technician_id: string
          technician_notes: string | null
          terms_accepted: boolean
          tracking_token: string
          updated_at: string
          warranty_days: number
        }
        Insert: {
          accessories?: string[]
          alternative_phone?: string | null
          assigned_technician_id?: string | null
          cargos_adicionales?: Json
          checklist?: Json
          client_id?: string | null
          client_signature?: string | null
          company_id: string
          created_at?: string
          current_branch_id?: string | null
          customer_name: string
          customer_phone: string
          delivered_at?: string | null
          deposit_amount?: number
          deposit_date?: string | null
          deposit_payment_method?: string | null
          device_pattern?: number[] | null
          device_pin?: string | null
          device_type: string
          estimated_delivery_date?: string | null
          final_payment_date?: string | null
          financial_documents?: Json
          has_case?: boolean
          has_esim?: boolean
          has_sd?: boolean
          has_sim?: boolean
          id?: string
          imei?: string | null
          interrupted_at?: string | null
          interruption_reason?: string | null
          marca?: string | null
          modelo?: string | null
          order_number: string
          original_quote_amount?: number | null
          photos?: string[]
          priority?: string
          problem_description?: string | null
          problem_other?: string | null
          problems?: string[]
          quote_amount?: number
          quote_responded_at?: string | null
          quote_response?: string | null
          quote_response_note?: string | null
          received_branch_id?: string | null
          received_by_id?: string | null
          secondary_contact_name?: string | null
          secondary_phone?: string | null
          senia_amount?: number
          status?: string
          status_changed_at?: string
          technician_id: string
          technician_notes?: string | null
          terms_accepted?: boolean
          tracking_token?: string
          updated_at?: string
          warranty_days?: number
        }
        Update: {
          accessories?: string[]
          alternative_phone?: string | null
          assigned_technician_id?: string | null
          cargos_adicionales?: Json
          checklist?: Json
          client_id?: string | null
          client_signature?: string | null
          company_id?: string
          created_at?: string
          current_branch_id?: string | null
          customer_name?: string
          customer_phone?: string
          delivered_at?: string | null
          deposit_amount?: number
          deposit_date?: string | null
          deposit_payment_method?: string | null
          device_pattern?: number[] | null
          device_pin?: string | null
          device_type?: string
          estimated_delivery_date?: string | null
          final_payment_date?: string | null
          financial_documents?: Json
          has_case?: boolean
          has_esim?: boolean
          has_sd?: boolean
          has_sim?: boolean
          id?: string
          imei?: string | null
          interrupted_at?: string | null
          interruption_reason?: string | null
          marca?: string | null
          modelo?: string | null
          order_number?: string
          original_quote_amount?: number | null
          photos?: string[]
          priority?: string
          problem_description?: string | null
          problem_other?: string | null
          problems?: string[]
          quote_amount?: number
          quote_responded_at?: string | null
          quote_response?: string | null
          quote_response_note?: string | null
          received_branch_id?: string | null
          received_by_id?: string | null
          secondary_contact_name?: string | null
          secondary_phone?: string | null
          senia_amount?: number
          status?: string
          status_changed_at?: string
          technician_id?: string
          technician_notes?: string | null
          terms_accepted?: boolean
          tracking_token?: string
          updated_at?: string
          warranty_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_company_fk"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_current_branch_id_fkey"
            columns: ["current_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_received_branch_id_fkey"
            columns: ["received_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_received_by_id_fkey"
            columns: ["received_by_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_technician_id_fkey"
            columns: ["technician_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_method_presets: {
        Row: {
          company_id: string
          created_at: string
          id: string
          label: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          label: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          label?: string
        }
        Relationships: []
      }
      problem_presets: {
        Row: {
          company_id: string
          created_at: string
          id: string
          label: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          label: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          label?: string
        }
        Relationships: []
      }
      product_sales: {
        Row: {
          branch_id: string | null
          category_name: string | null
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          inventory_item_id: string | null
          payment_method: string | null
          product_name: string
          quantity: number
          sale_group_id: string | null
          subcategory_name: string | null
          unit_cost: number
          unit_price: number
        }
        Insert: {
          branch_id?: string | null
          category_name?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_item_id?: string | null
          payment_method?: string | null
          product_name: string
          quantity?: number
          sale_group_id?: string | null
          subcategory_name?: string | null
          unit_cost?: number
          unit_price?: number
        }
        Update: {
          branch_id?: string | null
          category_name?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_item_id?: string | null
          payment_method?: string | null
          product_name?: string
          quantity?: number
          sale_group_id?: string | null
          subcategory_name?: string | null
          unit_cost?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_sales_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_sales_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_sales_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_sales_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          branch_id: string | null
          business_name: string | null
          commission_rate: number
          company_id: string
          created_at: string
          evolution_instance_name: string | null
          full_name: string | null
          id: string
          is_super_admin: boolean
          notification_preferences: Json
          phone: string | null
          restrict_to_branch: boolean
          whatsapp_connected: boolean
          whatsapp_phone: string | null
        }
        Insert: {
          branch_id?: string | null
          business_name?: string | null
          commission_rate?: number
          company_id: string
          created_at?: string
          evolution_instance_name?: string | null
          full_name?: string | null
          id: string
          is_super_admin?: boolean
          notification_preferences?: Json
          phone?: string | null
          restrict_to_branch?: boolean
          whatsapp_connected?: boolean
          whatsapp_phone?: string | null
        }
        Update: {
          branch_id?: string | null
          business_name?: string | null
          commission_rate?: number
          company_id?: string
          created_at?: string
          evolution_instance_name?: string | null
          full_name?: string | null
          id?: string
          is_super_admin?: boolean
          notification_preferences?: Json
          phone?: string | null
          restrict_to_branch?: boolean
          whatsapp_connected?: boolean
          whatsapp_phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_company_fk"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_expenses: {
        Row: {
          active: boolean
          amount: number
          branch_id: string | null
          category: string
          company_id: string
          created_at: string
          created_by: string | null
          day_of_month: number | null
          day_of_week: number | null
          description: string | null
          frequency: string
          generated_through: string | null
          id: string
          notes: string | null
          payment_method: string | null
          start_date: string
        }
        Insert: {
          active?: boolean
          amount: number
          branch_id?: string | null
          category: string
          company_id: string
          created_at?: string
          created_by?: string | null
          day_of_month?: number | null
          day_of_week?: number | null
          description?: string | null
          frequency: string
          generated_through?: string | null
          id?: string
          notes?: string | null
          payment_method?: string | null
          start_date: string
        }
        Update: {
          active?: boolean
          amount?: number
          branch_id?: string | null
          category?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          day_of_month?: number | null
          day_of_week?: number | null
          description?: string | null
          frequency?: string
          generated_through?: string | null
          id?: string
          notes?: string | null
          payment_method?: string | null
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_expenses_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_expenses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_partners: {
        Row: {
          commission_rate: number
          created_at: string
          id: string
          name: string
          slug: string
        }
        Insert: {
          commission_rate?: number
          created_at?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          commission_rate?: number
          created_at?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      impultienda_events: {
        Row: {
          delivery_id: string
          error: string | null
          event: string
          is_test: boolean
          payload: Json
          processed_at: string | null
          received_at: string
          result: string | null
          sub_key: string | null
        }
        Insert: {
          delivery_id: string
          error?: string | null
          event: string
          is_test?: boolean
          payload: Json
          processed_at?: string | null
          received_at?: string
          result?: string | null
          sub_key?: string | null
        }
        Update: {
          delivery_id?: string
          error?: string | null
          event?: string
          is_test?: boolean
          payload?: Json
          processed_at?: string | null
          received_at?: string
          result?: string | null
          sub_key?: string | null
        }
        Relationships: []
      }
      impultienda_subscriptions: {
        Row: {
          amount: number | null
          billing_cycle: string
          buyer_country: string | null
          buyer_email: string
          buyer_name: string | null
          buyer_phone: string | null
          company_id: string | null
          created_at: string
          currency: string | null
          current_period_end: string | null
          invite_id: string | null
          last_event: string | null
          last_event_at: string | null
          last_paid_on: string | null
          order_id: string | null
          order_number: number | null
          payments_count: number
          promo_code: string | null
          bonus_months: number
          plan_type: string
          product_id: string | null
          status: string
          sub_key: string
          updated_at: string
        }
        Insert: {
          amount?: number | null
          billing_cycle: string
          buyer_country?: string | null
          buyer_email: string
          buyer_name?: string | null
          buyer_phone?: string | null
          company_id?: string | null
          created_at?: string
          currency?: string | null
          current_period_end?: string | null
          invite_id?: string | null
          last_event?: string | null
          last_event_at?: string | null
          last_paid_on?: string | null
          order_id?: string | null
          order_number?: number | null
          payments_count?: number
          promo_code?: string | null
          bonus_months?: number
          plan_type: string
          product_id?: string | null
          status?: string
          sub_key: string
          updated_at?: string
        }
        Update: {
          amount?: number | null
          billing_cycle?: string
          buyer_country?: string | null
          buyer_email?: string
          buyer_name?: string | null
          buyer_phone?: string | null
          company_id?: string | null
          created_at?: string
          currency?: string | null
          current_period_end?: string | null
          invite_id?: string | null
          last_event?: string | null
          last_event_at?: string | null
          last_paid_on?: string | null
          order_id?: string | null
          order_number?: number | null
          payments_count?: number
          promo_code?: string | null
          bonus_months?: number
          plan_type?: string
          product_id?: string | null
          status?: string
          sub_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      signup_invites: {
        Row: {
          amount_gs: number | null
          buyer_email: string | null
          impultienda_sub_key: string | null
          receipt_id: string | null
          source: string
          billing_cycle: string
          code: string
          created_at: string
          created_by: string | null
          id: string
          meta_report_error: string | null
          meta_reported_at: string | null
          note: string | null
          plan_expires_at: string
          plan_paid_from: string
          plan_type: string
          revoked_at: string | null
          used_at: string | null
          used_company_id: string | null
        }
        Insert: {
          amount_gs?: number | null
          buyer_email?: string | null
          impultienda_sub_key?: string | null
          receipt_id?: string | null
          source?: string
          billing_cycle: string
          code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          meta_report_error?: string | null
          meta_reported_at?: string | null
          note?: string | null
          plan_expires_at: string
          plan_paid_from: string
          plan_type: string
          revoked_at?: string | null
          used_at?: string | null
          used_company_id?: string | null
        }
        Update: {
          amount_gs?: number | null
          buyer_email?: string | null
          impultienda_sub_key?: string | null
          receipt_id?: string | null
          source?: string
          billing_cycle?: string
          code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          meta_report_error?: string | null
          meta_reported_at?: string | null
          note?: string | null
          plan_expires_at?: string
          plan_paid_from?: string
          plan_type?: string
          revoked_at?: string | null
          used_at?: string | null
          used_company_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signup_invites_used_company_id_fkey"
            columns: ["used_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      warranty_presets: {
        Row: {
          company_id: string
          created_at: string
          days: number
          id: string
          label: string
        }
        Insert: {
          company_id: string
          created_at?: string
          days: number
          id?: string
          label: string
        }
        Update: {
          company_id?: string
          created_at?: string
          days?: number
          id?: string
          label?: string
        }
        Relationships: []
      }
      whatsapp_templates: {
        Row: {
          body: string
          company_id: string
          event_key: string
          id: string
          updated_at: string
        }
        Insert: {
          body: string
          company_id: string
          event_key: string
          id?: string
          updated_at?: string
        }
        Update: {
          body?: string
          company_id?: string
          event_key?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_templates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      company_staff_can_close_caja: {
        Args: { _company_id: string }
        Returns: boolean
      }
      company_staff_can_view_gastos: {
        Args: { _company_id: string }
        Returns: boolean
      }
      generate_order_number: { Args: { _company_id: string }; Returns: string }
      generate_recurring_expenses: { Args: never; Returns: number }
      get_company_currency_by_code: { Args: { _code: string }; Returns: string }
      get_company_currency_by_tracking: { Args: { _token: string }; Returns: string }
      get_storefront_currency: { Args: { _slug: string }; Returns: string }
      claim_impultienda_purchase: {
        Args: { _email: string; _order_number: number }
        Returns: {
          billing_cycle: string | null
          code: string | null
          plan_expires_at: string | null
          plan_type: string | null
          status: string
        }[]
      }
      get_signup_invite: {
        Args: { _code: string }
        Returns: {
          billing_cycle: string
          plan_expires_at: string
          plan_type: string
          usable: boolean
        }[]
      }
      get_history_by_code: {
        Args: { _code: string }
        Returns: {
          created_at: string
          id: string
          image_urls: string[]
          note: string
          status: string
          status_label: string
        }[]
      }
      get_order_by_code: {
        Args: { _code: string }
        Returns: {
          accessories: string[]
          cargos_adicionales: Json
          checklist: Json
          company_logo_url: string
          company_name: string
          created_at: string
          deposit_amount: number
          device_type: string
          estimated_delivery_date: string
          financial_documents: Json
          id: string
          imei: string
          marca: string
          modelo: string
          order_number: string
          original_quote_amount: number
          photos: string[]
          problem_description: string
          problem_other: string
          problems: string[]
          quote_amount: number
          quote_responded_at: string
          quote_response: string
          quote_response_note: string
          status: string
          status_label: string
          technician_notes: string
          updated_at: string
        }[]
      }
      get_order_by_tracking: {
        Args: { _token: string }
        Returns: {
          accessories: string[]
          cargos_adicionales: Json
          checklist: Json
          company_logo_url: string
          company_name: string
          created_at: string
          deposit_amount: number
          device_type: string
          estimated_delivery_date: string
          financial_documents: Json
          id: string
          imei: string
          marca: string
          modelo: string
          order_number: string
          original_quote_amount: number
          photos: string[]
          problem_description: string
          problem_other: string
          problems: string[]
          quote_amount: number
          quote_responded_at: string
          quote_response: string
          quote_response_note: string
          status: string
          status_label: string
          technician_notes: string
          updated_at: string
        }[]
      }
      get_order_history_by_tracking: {
        Args: { _token: string }
        Returns: {
          created_at: string
          id: string
          image_urls: string[]
          note: string
          status: string
          status_label: string
        }[]
      }
      get_technical_notes_by_code: {
        Args: { _code: string }
        Returns: {
          created_at: string
          id: string
          note: string
        }[]
      }
      get_technical_notes_by_tracking: {
        Args: { _token: string }
        Returns: {
          created_at: string
          id: string
          note: string
        }[]
      }
      get_tracking_og_info: {
        Args: { _code: string }
        Returns: {
          company_logo_url: string
          company_name: string
          device_type: string
          order_number: string
          status: string
        }[]
      }
      get_user_branch: { Args: { _user_id: string }; Returns: string }
      get_my_company_access: {
        Args: never
        Returns: {
          access_until: string
          billing_cycle: string
          blocked: boolean
          company_created_at: string
          grace_days: number
          is_active: boolean
          kind: string
          lapsed: boolean
          plan_expires_at: string
          plan_paid_from: string
          today: string
          trial_ends_at: string
        }[]
      }
      get_user_company: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_branch_restricted: { Args: { _user_id: string }; Returns: boolean }
      is_company_active: { Args: { _company_id: string }; Returns: boolean }
      plan_grace_days: { Args: never; Returns: number }
      trial_default_days: { Args: never; Returns: number }
      superadmin_followup_overview: {
        Args: never
        Returns: {
          admin_name: string
          admin_phone: string
          company_id: string
          last_contact_at: string
          last_contact_kind: string
          last_order_at: string
          orders_count: number
        }[]
      }
      plan_is_lapsed: {
        Args: { _expires: string; _grace: number; _today: string }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      recurring_expense_is_due: {
        Args: {
          p_date: string
          p_day_of_month: number
          p_day_of_week: number
          p_frequency: string
        }
        Returns: boolean
      }
      transfer_order_to_branch: {
        Args: { _branch_id: string; _order_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "staff" | "superadmin" | "recepcion"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["admin", "staff", "superadmin", "recepcion"],
    },
  },
} as const
