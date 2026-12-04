export type CatalogDesignStatus = 'draft' | 'active' | 'archived';

export type OrderLifecycleStatus =
  | 'pending_approval'
  | 'awaiting_customer'
  | 'confirmed'
  | 'in_production'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type OrderSource = 'custom_quote' | 'catalog_design';
export type OrderType = 'bulk' | 'sample';
export type PaymentStatus =
  | 'unpaid'
  | 'deposit_requested'
  | 'deposit_paid'
  | 'balance_requested'
  | 'paid'
  | 'refunded';

export interface FabricOption {
  id: string;
  name: string;
  slug: string;
  gsm: number | null;
  composition: string | null;
  finish_notes: string | null;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface DesignPriceTier {
  id: string;
  design_id: string;
  min_qty: number;
  max_qty: number | null;
  unit_price: number;
  sort_order: number;
}

export interface DesignColorway {
  id: string;
  design_id: string;
  name: string;
  hex_primary: string;
  hex_secondary: string | null;
  preview_image_url: string | null;
  sort_order: number;
}

export interface DesignFabricLink {
  design_id: string;
  fabric_id: string;
  price_delta: number;
  is_default: boolean;
  fabric?: FabricOption;
}

export interface CollarOption {
  name: string;
  price_delta: number;
}

export interface TextColorOption {
  name: string;
  hex: string;
}

export interface CustomizationSchema {
  logoSlots: string[];
  enableNameStyle: boolean;
  enableNumberStyle: boolean;
  enableTeamName: boolean;
  allowedFonts: string[];
  allowedTextColors: TextColorOption[];
}

export interface DesignDraft {
  id: string;
  design_id: string;
  design_slug: string;
  title: string;
  draft_data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface CatalogDesign {
  id: string;
  slug: string;
  title: string;
  category: string;
  subcategory: string;
  sku: string;
  short_description: string | null;
  description: string | null;
  front_image_url: string;
  back_image_url: string | null;
  detail_image_urls: string[];
  moq: number;
  sample_price: number | null;
  lead_time_min_days: number;
  lead_time_max_days: number;
  allow_logo_upload: boolean;
  allow_roster_input: boolean;
  allow_color_custom: boolean;
  collar_options?: CollarOption[];
  customization_schema?: CustomizationSchema;
  status: CatalogDesignStatus;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
  tiers?: DesignPriceTier[];
  colorways?: DesignColorway[];
  fabrics?: DesignFabricLink[];
}

export interface OrderRosterEntry {
  id?: string;
  order_item_id?: string;
  player_name: string | null;
  player_number: string | null;
  size: string;
  notes?: string | null;
}

export interface OrderItem {
  id: string;
  order_id: string;
  design_id: string | null;
  design_title: string;
  design_sku: string | null;
  colorway_id: string | null;
  colorway_name: string | null;
  fabric_id: string | null;
  fabric_name: string | null;
  size_breakdown: Record<string, number>;
  quantity: number;
  unit_price: number;
  line_total: number;
  logo_url: string | null;
  customization_notes: string | null;
  created_at?: string;
  roster_entries?: OrderRosterEntry[];
}

export interface OrderPayment {
  id: string;
  order_id: string;
  milestone: 'deposit' | 'balance' | 'sample' | 'refund';
  amount: number;
  currency: string;
  method: string | null;
  reference_code: string | null;
  proof_url: string | null;
  status: 'pending' | 'verified' | 'failed' | 'refunded';
  notes: string | null;
  recorded_by: string | null;
  recorded_at: string | null;
  created_at: string;
}

export interface OrderEvent {
  id: string;
  order_id: string;
  actor_type: 'customer' | 'staff' | 'system';
  actor_id: string | null;
  event_type: string;
  title: string;
  message: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}
