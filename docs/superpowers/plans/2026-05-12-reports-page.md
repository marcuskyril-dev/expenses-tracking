# Reports Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the MVP `/reports` page that shows a monthly numbers-only summary (totals, by category bars, by payer) with a prev/next month selector, backed by Supabase `get_monthly_summary`.

**Architecture:** Implement `app/(app)/reports/page.tsx` as a Server Component that reads `household_id` from cookies and fetches monthly summary via Supabase RPC. Use URL query `?month=YYYY-MM` for month selection and shallow navigation via `Link`. Render three sections in cards and handle empty/error states gracefully.

**Tech Stack:** Next.js 15 App Router, TypeScript (strict), Tailwind, shadcn/ui, Supabase (`@supabase/ssr` server client wrapper).

---

## File Structure (create/modify)

- **Modify**: `app/(app)/reports/page.tsx` — replace “Coming soon” with full monthly reports UI
- **Create**: `lib/supabase/reports.ts` — server-only helper to call `get_monthly_summary` RPC
- **Create**: `lib/utils/month.ts` — parse/format `YYYY-MM`, compute prev/next month
- **Create** (optional but recommended): `components/reports/monthly-summary.tsx` — pure presentational component used by the page (Server Component friendly)

## Task 1: Add month parsing + navigation helpers

**Files:**
- Create: `lib/utils/month.ts`
- Test: `lib/utils/month.test.ts` (or project’s existing test location, if present)

- [ ] **Step 1: Check existing test setup**

Run: `ls` and look for `vitest`, `jest`, or `tests/` conventions in `package.json`.

- [ ] **Step 2: Write failing tests for month helpers**

Create `lib/utils/month.test.ts` with tests for:
- parsing `YYYY-MM`
- rejecting invalid values
- formatting label (e.g. May 2026)
- computing prev/next month across year boundaries

- [ ] **Step 3: Run tests to verify failure**

Run the project test command (based on Step 1).

- [ ] **Step 4: Implement `lib/utils/month.ts` minimally**

Export:
- `parseYearMonth(input: string | null | undefined): { year: number; month: number } | null`
- `formatYearMonthLabel(year: number, month: number): string`
- `prevYearMonth(year: number, month: number): { year: number; month: number }`
- `nextYearMonth(year: number, month: number): { year: number; month: number }`
- `toYearMonthParam(year: number, month: number): string` → `YYYY-MM`

- [ ] **Step 5: Run tests to verify pass**

Run: test command from Step 1.

- [ ] **Step 6: Commit**

```bash
git add lib/utils/month.ts lib/utils/month.test.ts
git commit -m "feat: add year-month helpers for reports"
```

## Task 2: Add Supabase reports fetcher (RPC wrapper)

**Files:**
- Create: `lib/supabase/reports.ts`
- Test: `lib/supabase/reports.test.ts` (or skip if no unit test framework yet; prefer adding at least type-level tests)

- [ ] **Step 1: Define types for RPC output**

In `lib/supabase/reports.ts`, define:
- `MonthlySummaryCategoryRow`
- `MonthlySummaryPayerRow`
- `MonthlySummary`

Ensure numeric fields are treated as strings if Supabase returns them as such; normalize to display-safe strings.

- [ ] **Step 2: Implement `getMonthlySummary`**

Signature:
- `export async function getMonthlySummary(input: { householdId: string; year: number; month: number }): Promise<{ data: MonthlySummary | null; error: string | null }>`

Use `createServerSupabaseClient()` and call:
- `supabase.rpc("get_monthly_summary", { p_household_id: householdId, p_year: year, p_month: month })`

- [ ] **Step 3: Smoke-check types with `tsc`**

Run: `pnpm typecheck` / `npm run typecheck` / `bun run typecheck` (based on repo scripts).

- [ ] **Step 4: Commit**

```bash
git add lib/supabase/reports.ts
git commit -m "feat: add monthly summary RPC wrapper"
```

## Task 3: Build the Reports page UI (Server Component)

**Files:**
- Modify: `app/(app)/reports/page.tsx`
- Create (optional): `components/reports/monthly-summary.tsx`

- [ ] **Step 1: Implement month selection from `searchParams`**

In `app/(app)/reports/page.tsx`, accept:
- `searchParams?: { month?: string }`

Use `parseYearMonth(searchParams?.month)`; if null, use current month.

- [ ] **Step 2: Read `household_id` cookie and fetch summary**

Use `cookies()` from `next/headers` to read `household_id`.
If missing, render a minimal error state (should not happen due to middleware, but keep page resilient).

Call `getMonthlySummary`.

- [ ] **Step 3: Render layout**

Render:
- `PageHeader` title + description
- Month selector row with:
  - Prev link → same page with `?month=prev`
  - Next link → same page with `?month=next`
  - Center label (formatted)
- Cards/sections:
  - Totals (subtotal, gst_total, total)
  - By category: bars sorted desc, width computed as `(row.subtotal / maxSubtotal) * 100%` with min width for non-zero
  - By payer: list sorted desc

- [ ] **Step 4: Empty and error states**

If totals are zero and arrays empty: show “No expenses this month.”
If RPC returns error: show a subtle error banner and keep UI skeleton.

- [ ] **Step 5: Run lint + typecheck**

Run: `bun run lint` and `bun run typecheck` (or repo equivalents).

- [ ] **Step 6: Commit**

```bash
git add app/(app)/reports/page.tsx components/reports/monthly-summary.tsx
git commit -m "feat: implement monthly reports page"
```

## Task 4: Visual polish + accessibility pass

**Files:**
- Modify: `app/(app)/reports/page.tsx` and/or `components/reports/monthly-summary.tsx`

- [ ] **Step 1: Keyboard and a11y checks**

Ensure:
- Buttons/links have clear labels
- Month selector is readable on mobile
- Bar list has text equivalents (not color-only)

- [ ] **Step 2: Run lint**

Run repo lint command.

- [ ] **Step 3: Commit**

```bash
git add app/(app)/reports/page.tsx components/reports/monthly-summary.tsx
git commit -m "chore: polish reports page layout"
```

