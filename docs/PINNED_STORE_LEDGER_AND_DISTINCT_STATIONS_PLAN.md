# 📌 PINNED PLAN — Store Stock Ledger & 6 Distinct Production Stations

**Status:** Pinned for future implementation (approved in concept, deferred by user on 2026-12-08)  
**Scope:** `factory-dashboard` (`company.thehrsports.com`) + `supabase`

---

## Part 1: Store & Material Management Upgrade (`/store`)

### Problem Solved
Currently, `public.store_records` only tracks job requisitions with manually entered `available_qty`, and requests/shortages do not notify the Owner or appear on the Owner's Home Dashboard.

### Target Architecture (Closed-Loop Store Flow)

1. **Master Stock Ledger (`public.store_stock` / `public.store_stock_movements`) — Tab 1: `Stock Ledger`**
   - Live inventory of all factory materials:
     - Fabrics (by GSM, type, color — kg / meters)
     - Sublimation Paper rolls & Inks
     - Threads, Zippers, Ribbing, Trims
     - Polybags & Shipping Cartons
   - Fields per item: `name`, `category`, `unit` (`kg` / `meters` / `pcs` / `rolls`), `on_hand_qty`, `reorder_level`, `supplier_name`, `location_rack`, `updated_at`.
   - **`+ Stock In (GRN)`** action for **Aamir (Store)** and **Owner**: adds incoming supplier stock, updates `on_hand_qty`, logs movement history, and automatically re-evaluates open `Shortage` requisitions.

2. **Floor → Store Material Request (1-Click from Stations)**
   - **Cutting, Printing, Stitching, and Packing** station cards get a **"Request Material from Store"** button.
   - Operator selects material from the live Stock Ledger + enters `Required Qty` (linked to `job_no`).
   - **Automatic Stock Verification:**
     - If `on_hand_qty >= required_qty`: creates a `Pending` requisition in `store_records` → sends notification to **Aamir (Store)** and **Owner**.
     - If `on_hand_qty < required_qty`: automatically flags **`Shortage`** with exact shortfall (`required - on_hand`) → sends an **Urgent Notification** directly to **Owner** + **Aamir**.

3. **Owner Visibility (Mandatory)**
   - **Notification Bell:** Owner receives live notifications for every new floor material request, every **Shortage** (marked Urgent), and every **Low Stock** warning.
   - **Owner Home Dashboard (`OwnerOverviewTab`):** Dedicated **Store Alerts & Pending Requisitions** widget showing open shortages, low-stock items, and pending floor requests with 1-click link to `/store`.

4. **Issuing & Auto-Deduction — Tab 2: `Job Requisitions` & Tab 3: `Store History & KPIs`**
   - When Aamir clicks **"Issue to Floor"**:
     - Automatically deducts `issued_qty` from `store_stock.on_hand_qty`.
     - Logs an `OUT` transaction in `store_stock_movements` tied to `job_no` and `issued_by`.
     - Notifies the requesting station + Owner that material has been issued.
     - If remaining `on_hand_qty <= reorder_level`, fires an automatic **Low Stock Alert** to **Owner** and **Aamir**.
   - **Store History & KPIs Tab:** Paginated (`25/page`) with Custom Date Range (`From` / `To`), showing total requisitions fulfilled, active shortages, stock-in/out audit trail, and average issue time.
   - **Privacy Rule:** Store (`aamir`) never sees client pricing, quotations, or billing.

---

## Part 2: 6 Stage-Distinct Production Stations

### Problem Solved
Currently all 6 station pages (`/stations/cutting`, `printing`, `heat-transfer`, `stitching`, `packing`, `dispatch`) render the same generic 3-column Kanban (`VisualStationBoard.tsx`).

### Target Station-Specific Floor UX

All 6 stations will include:
- Live **`HHh MMm SSs` Target Shift Countdown** (matching QC) whenever Operations Coordinator (`hamza`) sets a stage target.
- Full trilingual support (**English / Urdu / Roman Urdu**).
- Zero `"SLA"` jargon and strict commercial privacy (no prices/quotations/billing amounts).

| # | Station | Route | Distinct Floor Controls & Workflow |
|---|---|---|---|
| **01** | **Cutting** | `/stations/cutting` | **Bundle & Lay Cutting Desk** — Size-Mix breakdown (`XS / S / M / L / XL / 2XL`) from `job_line_items.size_mix`, Fabric GSM & roll spec, step checklist (**Fabric Check → Lay → Cut → Bundled**), and 1-click **"Request Fabric from Store"** button. |
| **02** | **Printing** | `/stations/printing` | **Sublimation Plotter Console** — Plotter selector (`Plotter 1 / 2 / 3`), Paper Roll & Linear Meters tracker, RIP Artwork File / Color Proof check, and Reprint counter to track paper/ink waste. |
| **03** | **Heat Transfer** | `/stations/heat-transfer` | **Rotary Calender Press Panel** — Machine preset strip (**Temp `210°C` / Dwell `28s` / Pressure**), transfer paper-to-fabric match confirmation, **QC Rework highlight** banner for returned batches, and batch piece counter. |
| **04** | **Stitching** | `/stations/stitching` | **Sewing Line & Operation Board** — Sewing Line / Tailor Master (or Contract Base) assignment, operation checkpoints (**Collar → Sleeves → Side Seam → Hem → Size Labels**), 1-click **"Request Thread/Trims from Store"**, and **"Handover to QC"** trigger (notifies Ashfaq + starts QC timer). |
| **05** | **Packing** | `/stations/packing` | **Size-Wise Polybag & Carton Desk** — Verify packed piece counts against each **Size-Mix** (`S / M / L / XL`), enter **Total Cartons** & **Gross Weight (kg)**, checklist (**Polybag / Barcode / Carton Marks**), and 1-click **"Request Polybags/Cartons from Store"**. |
| **06** | **Dispatch** | `/stations/dispatch` | **Shipment Manifest Gate** — Ready-to-Ship Manifest cards (not generic Kanban): **Courier selector (`DHL / FedEx / UPS / TCS / Local Cargo`)**, **AWB / Tracking #**, Carton & Weight summary from Packing, **Billing Clearance badge** (`Cleared` / `Pending` from Accounts — status only, no money amounts), and **"Confirm Shipped → Notify Client Portal"** button. |
