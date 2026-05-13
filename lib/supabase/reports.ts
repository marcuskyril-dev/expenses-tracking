import { createServerSupabaseClient } from "@/lib/supabase/server";

export type MonthlySummaryCategoryRow = {
  category_id: string;
  name: string;
  color: string;
  icon: string;
  subtotal: string;
};

export type MonthlySummaryPayerRow = {
  member_id: string;
  display_name: string;
  subtotal: string;
};

export type MonthlySummary = {
  subtotal: string;
  gst_total: string;
  total: string;
  by_category: MonthlySummaryCategoryRow[];
  by_payer: MonthlySummaryPayerRow[];
};

export type YearlyMonthTotalRow = {
  month: number;
  subtotal: string;
  gst_total: string;
  total: string;
};

export type YearlyCategorySummaryRow = {
  category_id: string;
  name: string;
  color: string;
  icon: string;
  subtotal: string;
  line_item_count: number;
};

function toMoneyString(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return value.toFixed(2);
  if (typeof value === "string") {
    const n = Number(value);
    if (Number.isFinite(n)) return n.toFixed(2);
  }
  return "0.00";
}

function moneyStringToCents(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return moneyStringToCents(value.toFixed(2));
  }
  if (typeof value !== "string") return 0;
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const negative = trimmed.startsWith("-");
  const s = negative ? trimmed.slice(1) : trimmed;
  const [wholeRaw, fracRaw = ""] = s.split(".");
  const wholeDigits = wholeRaw.replace(/[^\d]/g, "");
  const fracDigits = fracRaw.replace(/[^\d]/g, "").slice(0, 2).padEnd(2, "0");
  if (!wholeDigits) return 0;
  const cents = Number(wholeDigits) * 100 + Number(fracDigits || "0");
  return negative ? -cents : cents;
}

function centsToMoneyString(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const result = `${String(whole)}.${String(frac).padStart(2, "0")}`;
  return negative ? `-${result}` : result;
}

function rateStringToPartsPer10k(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return rateStringToPartsPer10k(value.toFixed(4));
  }
  if (typeof value !== "string") return 0;
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const negative = trimmed.startsWith("-");
  const s = negative ? trimmed.slice(1) : trimmed;
  const [wholeRaw, fracRaw = ""] = s.split(".");
  const wholeDigits = wholeRaw.replace(/[^\d]/g, "") || "0";
  const fracDigits = fracRaw.replace(/[^\d]/g, "").slice(0, 4).padEnd(4, "0");
  const parts = Number(wholeDigits) * 10000 + Number(fracDigits || "0");
  return negative ? -parts : parts;
}

function multiplyCentsByRate10k(cents: number, rate10k: number): number {
  // Round half up: round((cents * rate10k) / 10000)
  return Math.round((cents * rate10k) / 10000);
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function parseCategoryRows(value: unknown): MonthlySummaryCategoryRow[] {
  return asArray(value)
    .map((row): MonthlySummaryCategoryRow | null => {
      if (!row || typeof row !== "object") return null;
      const r = row as Record<string, unknown>;
      const category_id = typeof r.category_id === "string" ? r.category_id : null;
      const name = typeof r.name === "string" ? r.name : null;
      const color = typeof r.color === "string" ? r.color : null;
      const icon = typeof r.icon === "string" ? r.icon : null;
      if (!category_id || !name || !color || !icon) return null;
      return {
        category_id,
        name,
        color,
        icon,
        subtotal: toMoneyString(r.subtotal),
      };
    })
    .filter((x): x is MonthlySummaryCategoryRow => x !== null);
}

function parsePayerRows(value: unknown): MonthlySummaryPayerRow[] {
  return asArray(value)
    .map((row): MonthlySummaryPayerRow | null => {
      if (!row || typeof row !== "object") return null;
      const r = row as Record<string, unknown>;
      const member_id = typeof r.member_id === "string" ? r.member_id : null;
      const display_name = typeof r.display_name === "string" ? r.display_name : null;
      if (!member_id || !display_name) return null;
      return {
        member_id,
        display_name,
        subtotal: toMoneyString(r.subtotal),
      };
    })
    .filter((x): x is MonthlySummaryPayerRow => x !== null);
}

function toDateString(year: number, month: number, day: number) {
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

function nextMonthStartDate(year: number, month: number) {
  if (month === 12) return toDateString(year + 1, 1, 1);
  return toDateString(year, month + 1, 1);
}

function nextYearStartDate(year: number) {
  return toDateString(year + 1, 1, 1);
}

function endExclusiveForYearAggregation(year: number, today: Date) {
  const todayYear = today.getFullYear();
  if (year < todayYear) return nextYearStartDate(year);
  if (year > todayYear) return toDateString(year, 1, 1);
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  return toDateString(
    tomorrow.getFullYear(),
    tomorrow.getMonth() + 1,
    tomorrow.getDate(),
  );
}

function monthFromOccurredAt(value: unknown): number | null {
  if (typeof value !== "string" || !value) return null;
  const match = /^(\d{4})-(\d{2})-\d{2}/.exec(value);
  if (!match) return null;
  const month = Number(match[2]);
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  return month;
}

type CategoryMeta = {
  id: string;
  name: string;
  color: string;
  icon: string;
};

function categoryMetaFromItemRow(row: Record<string, unknown>): CategoryMeta {
  const categoryObj = row.category;
  const categoryRecord =
    categoryObj && typeof categoryObj === "object"
      ? (categoryObj as Record<string, unknown>)
      : null;

  return {
    id:
      categoryRecord && typeof categoryRecord.id === "string"
        ? categoryRecord.id
        : "uncategorized",
    name:
      categoryRecord && typeof categoryRecord.name === "string"
        ? categoryRecord.name
        : "Uncategorized",
    color:
      categoryRecord && typeof categoryRecord.color === "string"
        ? categoryRecord.color
        : "#8c706f",
    icon:
      categoryRecord && typeof categoryRecord.icon === "string"
        ? categoryRecord.icon
        : "❓",
  };
}

async function fetchExpensesInRange(input: {
  householdId: string;
  startInclusive: string;
  endExclusive: string;
}): Promise<{
  expenseRows: Array<Record<string, unknown>>;
  error: string | null;
}> {
  const supabase = await createServerSupabaseClient();
  const { data: expenses, error: expensesError } = await supabase
    .from("expenses")
    .select("id, paid_by, occurred_at, gst_enabled, gst_rate")
    .eq("household_id", input.householdId)
    .gte("occurred_at", input.startInclusive)
    .lt("occurred_at", input.endExclusive);

  if (expensesError) {
    return { expenseRows: [], error: expensesError.message };
  }

  return { expenseRows: (expenses as Array<Record<string, unknown>> | null) ?? [], error: null };
}

async function fetchItemsForExpenseIds(expenseIds: string[]): Promise<{
  itemsRows: Array<Record<string, unknown>>;
  error: string | null;
}> {
  if (expenseIds.length === 0) {
    return { itemsRows: [], error: null };
  }

  const supabase = await createServerSupabaseClient();
  const { data: items, error: itemsError } = await supabase
    .from("expense_items")
    .select("expense_id, amount, category:categories(id, name, color, icon)")
    .in("expense_id", expenseIds);

  if (itemsError) {
    return { itemsRows: [], error: itemsError.message };
  }

  return { itemsRows: (items as Array<Record<string, unknown>> | null) ?? [], error: null };
}

function buildExpenseSubtotalCents(
  itemsRows: Array<Record<string, unknown>>,
): Map<string, number> {
  const expenseSubtotalCents = new Map<string, number>();

  for (const row of itemsRows) {
    const expenseId = typeof row.expense_id === "string" ? row.expense_id : null;
    if (!expenseId) continue;
    const amountCents = moneyStringToCents(row.amount);
    expenseSubtotalCents.set(expenseId, (expenseSubtotalCents.get(expenseId) ?? 0) + amountCents);
  }

  return expenseSubtotalCents;
}

function isRpcMissing(message: string) {
  const m = message.toLowerCase();
  return (
    m.includes("get_monthly_summary") &&
    (m.includes("not found") ||
      m.includes("does not exist") ||
      m.includes("could not find") ||
      m.includes("pgrst"))
  );
}

async function getMonthlySummaryFallback(input: {
  householdId: string;
  year: number;
  month: number;
}): Promise<{ data: MonthlySummary | null; error: string | null }> {
  const start = toDateString(input.year, input.month, 1);
  const endExclusive = nextMonthStartDate(input.year, input.month);

  const { expenseRows, error: expensesError } = await fetchExpensesInRange({
    householdId: input.householdId,
    startInclusive: start,
    endExclusive,
  });

  if (expensesError) return { data: null, error: expensesError };

  const expenseIds = expenseRows
    .map((r) => (typeof r.id === "string" ? r.id : null))
    .filter((x): x is string => !!x);

  if (expenseIds.length === 0) {
    return {
      data: {
        subtotal: "0.00",
        gst_total: "0.00",
        total: "0.00",
        by_category: [],
        by_payer: [],
      },
      error: null,
    };
  }

  const payerIds = expenseRows
    .map((r) => (typeof r.paid_by === "string" ? r.paid_by : null))
    .filter((x): x is string => !!x);

  const supabase = await createServerSupabaseClient();
  const { data: payers, error: payersError } = await supabase
    .from("household_members")
    .select("id, display_name")
    .in("id", payerIds);

  if (payersError) return { data: null, error: payersError.message };

  const payerNameById = new Map<string, string>();
  ((payers as Array<Record<string, unknown>> | null) ?? []).forEach((r) => {
    const id = typeof r.id === "string" ? r.id : null;
    const name = typeof r.display_name === "string" ? r.display_name : null;
    if (id && name) payerNameById.set(id, name);
  });

  const { itemsRows, error: itemsError } = await fetchItemsForExpenseIds(expenseIds);
  if (itemsError) return { data: null, error: itemsError };

  const expenseSubtotalCents = buildExpenseSubtotalCents(itemsRows);
  const categorySubtotalCents = new Map<
    string,
    { id: string; name: string; color: string; icon: string; subtotalCents: number }
  >();
  const payerSubtotalCents = new Map<string, { id: string; name: string; subtotalCents: number }>();

  for (const row of itemsRows) {
    const expenseId = typeof row.expense_id === "string" ? row.expense_id : null;
    if (!expenseId) continue;
    const amountCents = moneyStringToCents(row.amount);
    const category = categoryMetaFromItemRow(row);

    const existing = categorySubtotalCents.get(category.id);
    if (existing) {
      existing.subtotalCents += amountCents;
    } else {
      categorySubtotalCents.set(category.id, {
        id: category.id,
        name: category.name,
        color: category.color,
        icon: category.icon,
        subtotalCents: amountCents,
      });
    }
  }

  let subtotalCents = 0;
  let gstTotalCents = 0;

  for (const expense of expenseRows) {
    const expenseId = typeof expense.id === "string" ? expense.id : null;
    const paidBy = typeof expense.paid_by === "string" ? expense.paid_by : null;
    if (!expenseId || !paidBy) continue;

    const expSubtotal = expenseSubtotalCents.get(expenseId) ?? 0;
    subtotalCents += expSubtotal;

    const gstEnabled = expense.gst_enabled === true;
    const rate10k = rateStringToPartsPer10k(expense.gst_rate);
    const expGst = gstEnabled ? multiplyCentsByRate10k(expSubtotal, rate10k) : 0;
    gstTotalCents += expGst;

    const payerName = payerNameById.get(paidBy) ?? "Unknown";
    const existingPayer = payerSubtotalCents.get(paidBy);
    if (existingPayer) {
      existingPayer.subtotalCents += expSubtotal + expGst;
    } else {
      payerSubtotalCents.set(paidBy, { id: paidBy, name: payerName, subtotalCents: expSubtotal + expGst });
    }
  }

  const totalCents = subtotalCents + gstTotalCents;

  const byCategory: MonthlySummaryCategoryRow[] = Array.from(categorySubtotalCents.values())
    .map((c) => ({
      category_id: c.id,
      name: c.name,
      color: c.color,
      icon: c.icon,
      subtotal: centsToMoneyString(c.subtotalCents),
    }))
    .sort((a, b) => Number(b.subtotal) - Number(a.subtotal));

  const byPayer: MonthlySummaryPayerRow[] = Array.from(payerSubtotalCents.values())
    .map((p) => ({
      member_id: p.id,
      display_name: p.name,
      subtotal: centsToMoneyString(p.subtotalCents),
    }))
    .sort((a, b) => Number(b.subtotal) - Number(a.subtotal));

  return {
    data: {
      subtotal: centsToMoneyString(subtotalCents),
      gst_total: centsToMoneyString(gstTotalCents),
      total: centsToMoneyString(totalCents),
      by_category: byCategory,
      by_payer: byPayer,
    },
    error: null,
  };
}

export async function getMonthlySummary(input: {
  householdId: string;
  year: number;
  month: number;
}): Promise<{ data: MonthlySummary | null; error: string | null }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("get_monthly_summary", {
      p_household_id: input.householdId,
      p_year: input.year,
      p_month: input.month,
    });

    if (error) {
      if (isRpcMissing(error.message)) {
        return await getMonthlySummaryFallback(input);
      }
      return { data: null, error: error.message };
    }
    if (!data || typeof data !== "object") return { data: null, error: "No data returned" };

    const raw = data as Record<string, unknown>;
    const parsed: MonthlySummary = {
      subtotal: toMoneyString(raw.subtotal),
      gst_total: toMoneyString(raw.gst_total),
      total: toMoneyString(raw.total),
      by_category: parseCategoryRows(raw.by_category),
      by_payer: parsePayerRows(raw.by_payer),
    };

    return { data: parsed, error: null };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    return { data: null, error: message };
  }
}

export async function getMonthlyTotalsForYear(input: {
  householdId: string;
  year: number;
}): Promise<{ data: YearlyMonthTotalRow[] | null; error: string | null }> {
  try {
    const startInclusive = toDateString(input.year, 1, 1);
    const endExclusive = nextYearStartDate(input.year);

    const { expenseRows, error: expensesError } = await fetchExpensesInRange({
      householdId: input.householdId,
      startInclusive,
      endExclusive,
    });

    if (expensesError) return { data: null, error: expensesError };

    const expenseIds = expenseRows
      .map((r) => (typeof r.id === "string" ? r.id : null))
      .filter((x): x is string => !!x);

    const monthSubtotalCents = Array.from({ length: 12 }, () => 0);
    const monthGstCents = Array.from({ length: 12 }, () => 0);

    if (expenseIds.length === 0) {
      return {
        data: Array.from({ length: 12 }, (_, index) => ({
          month: index + 1,
          subtotal: "0.00",
          gst_total: "0.00",
          total: "0.00",
        })),
        error: null,
      };
    }

    const { itemsRows, error: itemsError } = await fetchItemsForExpenseIds(expenseIds);
    if (itemsError) return { data: null, error: itemsError };

    const expenseSubtotalCents = buildExpenseSubtotalCents(itemsRows);

    for (const expense of expenseRows) {
      const expenseId = typeof expense.id === "string" ? expense.id : null;
      const occurredAt = expense.occurred_at;
      if (!expenseId) continue;

      const month = monthFromOccurredAt(occurredAt);
      if (!month) continue;

      const expSubtotal = expenseSubtotalCents.get(expenseId) ?? 0;
      const gstEnabled = expense.gst_enabled === true;
      const rate10k = rateStringToPartsPer10k(expense.gst_rate);
      const expGst = gstEnabled ? multiplyCentsByRate10k(expSubtotal, rate10k) : 0;

      monthSubtotalCents[month - 1] += expSubtotal;
      monthGstCents[month - 1] += expGst;
    }

    return {
      data: Array.from({ length: 12 }, (_, index) => {
        const subtotalCents = monthSubtotalCents[index];
        const gstTotalCents = monthGstCents[index];
        return {
          month: index + 1,
          subtotal: centsToMoneyString(subtotalCents),
          gst_total: centsToMoneyString(gstTotalCents),
          total: centsToMoneyString(subtotalCents + gstTotalCents),
        };
      }),
      error: null,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    return { data: null, error: message };
  }
}

export async function getCategorySummariesForCalendarYear(input: {
  householdId: string;
  year: number;
  today?: Date;
}): Promise<{ data: YearlyCategorySummaryRow[] | null; error: string | null }> {
  try {
    const today = input.today ?? new Date();
    const startInclusive = toDateString(input.year, 1, 1);
    const endExclusive = endExclusiveForYearAggregation(input.year, today);

    const { expenseRows, error: expensesError } = await fetchExpensesInRange({
      householdId: input.householdId,
      startInclusive,
      endExclusive,
    });

    if (expensesError) return { data: null, error: expensesError };

    const expenseIds = expenseRows
      .map((r) => (typeof r.id === "string" ? r.id : null))
      .filter((x): x is string => !!x);

    if (expenseIds.length === 0) {
      return { data: [], error: null };
    }

    const { itemsRows, error: itemsError } = await fetchItemsForExpenseIds(expenseIds);
    if (itemsError) return { data: null, error: itemsError };

    const categoryTotals = new Map<
      string,
      CategoryMeta & { subtotalCents: number; lineItemCount: number }
    >();

    for (const row of itemsRows) {
      const category = categoryMetaFromItemRow(row);
      const amountCents = moneyStringToCents(row.amount);
      const existing = categoryTotals.get(category.id);

      if (existing) {
        existing.subtotalCents += amountCents;
        existing.lineItemCount += 1;
      } else {
        categoryTotals.set(category.id, {
          ...category,
          subtotalCents: amountCents,
          lineItemCount: 1,
        });
      }
    }

    const data = Array.from(categoryTotals.values())
      .map((category) => ({
        category_id: category.id,
        name: category.name,
        color: category.color,
        icon: category.icon,
        subtotal: centsToMoneyString(category.subtotalCents),
        line_item_count: category.lineItemCount,
      }))
      .sort((a, b) => Number(b.subtotal) - Number(a.subtotal));

    return { data, error: null };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    return { data: null, error: message };
  }
}

