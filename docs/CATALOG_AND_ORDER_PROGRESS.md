# Pre-Made 2D Apparel Catalog & Order System — Progress Snapshot

> **Pinned Project Status:** `2026-12-04` (Latest commit: `e259785`, live on `thehrsports.com` and `company.thehrsports.com`)  
> **Specification Reference:** `apparel_catalog_and_order_plan.md` (Revision 2.1)

---

## 1. Completed & Live in Production

### Database & Migrations (Supabase `pkbyeviilqdzlcvwndnd`)
- **`supabase/migrations/20261203173000_catalog_and_order_system.sql`**:
  - Created `fabrics` (seeded with 6 core fabrics), `catalog_designs`, `design_price_tiers`, `design_colorways`, `design_fabrics`, `order_items`, `order_roster_entries`, `order_payments`, and `order_events` with RLS policies.
  - Extended `orders` with `order_source` (`custom_quote` | `catalog_design`), `order_type` (`bulk` | `sample`), `currency`, `items_total`, `shipping_total`, `payment_status`, `approved_by`, `approved_at`, `rejection_reason`, `hold_note`, and `hold_expires_at`, plus `pending_approval` / `awaiting_customer` / `confirmed` / `rejected` statuses.
- **`supabase/migrations/20261204065000_catalog_enhancements_and_drafts.sql`**:
  - Added `collar_options` and `customization_schema` JSONB columns to `catalog_designs`.
  - Added `collar_name` and `customization_details` JSONB to `order_items`.
  - Created `design_drafts` for persistent saved drafts (logged-in `user_id` + 90-day `guest_token` cookie).

### Factory Dashboard (`factory-dashboard/`)
- **Apparel Catalog Manager (`/website-management/catalog`):**
  - Shopify-style drag-and-drop image uploader & drag-to-reorder slider (`front`, `back`, `detail` images stored in Cloudflare R2).
  - Named colorways with color picker + quick presets.
  - Add/remove **Collar Types** with optional price delta.
  - **Allowed Fabrics** selector + inline **Create New Fabric** inside the listing modal + standalone **Fabrics Library** tab.
  - Configurable **Customer Order Form Fields** (`Sports Kit Preset` / `Corporate Uniform Preset`), logo upload slots, Name/Number/Team Name toggles, **Open-Source Google Fonts** library with live preview + custom Google Font adder, and custom text color palette.
- **Pending Order Approvals (`/orders/pending`):**
  - Lists `pending_approval`, `awaiting_customer`, and `confirmed` orders with fabric, colorway, collar, sizes, roster, artwork links, and personalization specs.
  - Actions: **Approve & Confirm** (`confirmed`), **Suggest Alternative** (`awaiting_customer` + 7-day hold), **Decline** (`rejected`, no job created), and **Start Production & Create Job** (`in_production` + live `jobs` & `job_line_items`).
- **Mailcow Order Emails (`factory-dashboard/lib/email/catalog-orders.ts`):**
  - `Order Confirmed`, `Action Needed`, `Order Request Update` (declined), and `Production Started` templates (Apple-minimal white layout, zero emojis, zero staff names).

### Storefront & Client Portal (`thehrsports.com`)
- **Live Category Grids (`app/styles/[category]/StyleCategoryProductList.tsx`, `/api/catalog`):**
  - Replaces `"Coming Soon"` placeholders across `/custom-sportswear/*` and `/uniforms/*` with live `active` designs, fabric filter, sort, colorway swatches, and `"From $X / piece"`.
- **4-Tab Apple-Minimal 2D Design Customizer (`/apparel/design/[slug]`, `components/catalog/DesignOrderConfigurator.tsx`):**
  - **Style** tab (Colorway, Collar Type, Fabric, Volume Pricing with clickable tiers + custom quantity input).
  - **Logos** tab (multi-slot R2 uploads via `/api/uploads/sign` + **Artwork & Upload Policy** notice).
  - **Name & No.** tab (collapsible **Name Style**, **Number Style**, **Team Name** accordions with live Google Fonts previews, named color swatches, and position inputs).
  - **Order** tab (Size Quantities, structured **Player Roster** table with **Download Template (.xlsx)** and case-insensitive **Upload Excel / CSV**, `SizeChartModal`, delivery address, and guest-fill + sign-in-at-submit).
  - **Persistent Drafts (`/api/drafts`, `/api/drafts/[id]`):** `Save Draft` & `Saved (N)` modal persisted in Supabase for both guests and logged-in users.
- **Artwork & Upload Policy:** Added to Logos tab, `/request-a-quote` (`components/contact/DesignUploadZone.tsx`), and `/privacy-policy`.
- **Client Portal (`/portal/orders/[id]`, `/api/orders/[id]/customer-response`):** Supports UUID or `ORD-...` lookup and `Accept` / `Decline` buttons for `awaiting_customer` orders.

---

## 2. Deferred Items (Paused for Now)
1. **Payment Gateway & Deposit Instructions:** Waiting on Umair bhai's confirmation for bulk deposit %, bank transfer / gateway details, and shipping rules (`order_payments` and `payment_status` schema/API hooks are already in place).
2. **Scheduled Hold Reminders:** Day-3 reminder and Day-7 auto-expiry cron for `awaiting_customer` orders.
3. **Multi-Item Basket & Category Sample Seeding:** Adding multiple designs to one order and publishing initial sample designs via `/website-management/catalog`.
