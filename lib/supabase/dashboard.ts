import { createServerSupabaseClient } from "@/lib/supabase/server";

export type DashboardExpense = {
  id: string;
  name: string;
  occurred_at: string;
  total: string;
};

function moneyStringToCents(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return moneyStringToCents(value.toFixed(2));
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

function toDateString(year: number, month: number, day: number) {
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

function nextMonthStartDate(year: number, month: number) {
  if (month === 12) return toDateString(year + 1, 1, 1);
  return toDateString(year, month + 1, 1);
}

function startOfMonthISO(year: number, month: number) {
  return toDateString(year, month, 1);
}

export async function getDashboardData(input: {
  householdId: string;
  year: number;
  month: number;
  limit?: number;
}): Promise<{
  data: { monthTotal: string; expenses: DashboardExpense[] } | null;
  error: string | null;
}> {
  try {
    const supabase = await createServerSupabaseClient();

    const start = startOfMonthISO(input.year, input.month);
    const endExclusive = nextMonthStartDate(input.year, input.month);

    let query = supabase
      .from("expenses")
      .select("id, name, occurred_at, expense_items(amount)")
      .eq("household_id", input.householdId)
      .gte("occurred_at", start)
      .lt("occurred_at", endExclusive)
      .order("occurred_at", { ascending: false });

    if (input.limit !== undefined) {
      query = query.limit(input.limit);
    }

    const { data: expenses, error: expensesError } = await query;

    if (expensesError) return { data: null, error: expensesError.message };

    const rows = (expenses as Array<Record<string, unknown>> | null) ?? [];
    let monthTotalCents = 0;

    const mapped: DashboardExpense[] = rows
      .map((r): DashboardExpense | null => {
        const id = typeof r.id === "string" ? r.id : null;
        const name = typeof r.name === "string" ? r.name : "";
        const occurred_at = typeof r.occurred_at === "string" ? r.occurred_at : null;
        if (!id || !occurred_at) return null;

        const items = Array.isArray(r.expense_items) ? (r.expense_items as unknown[]) : [];
        const subtotalCents = items.reduce<number>((sum, item) => {
          if (!item || typeof item !== "object") return sum;
          const amount = (item as Record<string, unknown>).amount;
          return sum + moneyStringToCents(amount);
        }, 0);

        monthTotalCents += subtotalCents;

        return {
          id,
          name: name.trim() || "Untitled",
          occurred_at,
          total: centsToMoneyString(subtotalCents),
        };
      })
      .filter((x): x is DashboardExpense => x !== null);

    return {
      data: { monthTotal: centsToMoneyString(monthTotalCents), expenses: mapped },
      error: null,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    return { data: null, error: message };
  }
}

