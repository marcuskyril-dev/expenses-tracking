# Reports Page (MVP) — Design Spec

**Status:** Approved (2026-05-12)

## Goal

Implement the MVP `Reports` page to provide a **numbers-only monthly summary** for a household:

- Total spend (subtotal + GST)
- Breakdown by category (sorted by spend)
- Breakdown by payer (who paid what)
- Month selector (prev/next)

No charts or trend lines in MVP.

## Route + Rendering

- **Route:** `app/(app)/reports/page.tsx`
- **Rendering:** Server Component by default.
- **URL state:** selected month lives in `?month=YYYY-MM` so it’s shareable and bookmarkable.
- **Default month:** current month when `?month` is missing or invalid.

## Data & Access

- **Household context:** read `household_id` from the middleware cookie on the server.
- **Source:** Supabase RPC `get_monthly_summary(p_household_id, p_year, p_month)` returning:
  - `subtotal` (numeric)
  - `gst_total` (numeric)
  - `total` (numeric)
  - `by_category` (json) — `[{ category_id, name, color, icon, subtotal }]`
  - `by_payer` (json) — `[{ member_id, display_name, subtotal }]`

## UX / UI Layout

Page structure (single column, mobile-first):

- `PageHeader`: “Spending reports” + short description
- Month selector row:
  - Prev / Next buttons
  - Current month label (e.g. “May 2026”)
- Content cards/sections:
  1. **Totals**: Subtotal, GST, Total
  2. **By category**: horizontal bars, sorted descending by subtotal; show icon + name + amount
  3. **By payer**: list, sorted descending by subtotal; show display name + amount

## Empty / Error States

- If month has no spend (all totals zero and arrays empty): show a friendly empty state (“No expenses this month”) but keep the month selector.
- If data fetch fails: show a non-blocking error message and keep the month selector (page should still render).

## Non-Goals (Explicitly Out of Scope)

- Charts (trend lines, 3/6-month rolling)
- Drill-down into category → expenses
- Export (CSV/PDF)

