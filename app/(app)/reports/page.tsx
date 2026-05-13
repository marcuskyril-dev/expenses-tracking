import { CategorySpendingBarChart } from "@/components/reports/category-spending-bar-chart";
import { PayerSharePieChart } from "@/components/reports/payer-share-pie-chart";
import { YearlyCategorySummary } from "@/components/reports/yearly-category-summary";
import { YearlySpendingChart } from "@/components/reports/yearly-spending-chart";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/utils/cn";
import {
  currentYear,
  currentYearMonth,
  formatYearMonthLabel,
  nextYear,
  nextYearMonth,
  parseYear,
  parseYearMonth,
  prevYear,
  prevYearMonth,
  toYearMonthParam,
} from "@/lib/utils/month";
import { getDashboardData } from "@/lib/supabase/dashboard";
import {
  getCategorySummariesForCalendarYear,
  getMonthlySummary,
  getMonthlyTotalsForYear,
} from "@/lib/supabase/reports";
import { formatExpenseOccurredAt } from "@/lib/utils/human-date";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";

type ReportsTab = "month" | "year";

function formatMoney(value: string) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "$0.00";
  return `$${n.toFixed(2)}`;
}

function outlineLinkClassName() {
  return cn(
    "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap px-3 font-label text-sm font-bold leading-none text-on-surface rounded-lg transition-colors hover:bg-surface-container-low",
  );
}

function tabTriggerClassName(active: boolean) {
  return cn(
    "inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-md px-3 py-2 font-label text-sm font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25",
    active
      ? "bg-surface-container-lowest text-on-surface shadow-sm"
      : "text-on-surface-variant hover:text-on-surface",
  );
}

function parseReportsTab(value: string | undefined): ReportsTab {
  return value === "year" ? "year" : "month";
}

function reportsHref(tab: ReportsTab, month: string, year: number) {
  if (tab === "year") {
    return `/reports?tab=year&year=${year}&month=${month}`;
  }
  return `/reports?month=${month}`;
}

export default async function ReportsPage(props: {
  searchParams?: Promise<{ month?: string; tab?: string; year?: string }>;
}) {
  const searchParams = (await props.searchParams) ?? {};
  const tab = parseReportsTab(searchParams.tab);
  const parsedMonth = parseYearMonth(searchParams.month);
  const currentMonth = parsedMonth ?? currentYearMonth();
  const monthParam = toYearMonthParam(currentMonth.year, currentMonth.month);
  const selectedYear = parseYear(searchParams.year) ?? currentYear();
  const prevMonth = prevYearMonth(currentMonth.year, currentMonth.month);
  const nextMonth = nextYearMonth(currentMonth.year, currentMonth.month);
  const prevYearValue = prevYear(selectedYear);
  const nextYearValue = nextYear(selectedYear);

  const householdId = (await cookies()).get("household_id")?.value ?? null;
  const monthLabel = formatYearMonthLabel(currentMonth.year, currentMonth.month);
  const isCurrentYear = selectedYear === currentYear();

  const monthlyResult =
    tab === "month" && householdId
      ? await getMonthlySummary({
        householdId,
        year: currentMonth.year,
        month: currentMonth.month,
      })
      : { data: null, error: null as string | null };

  const monthlyExpensesResult =
    tab === "month" && householdId
      ? await getDashboardData({
        householdId,
        year: currentMonth.year,
        month: currentMonth.month,
      })
      : { data: null, error: null as string | null };

  const yearlyTotalsResult =
    tab === "year" && householdId
      ? await getMonthlyTotalsForYear({
        householdId,
        year: selectedYear,
      })
      : { data: null, error: null as string | null };

  const yearlyCategoriesResult =
    tab === "year" && householdId
      ? await getCategorySummariesForCalendarYear({
        householdId,
        year: selectedYear,
      })
      : { data: null, error: null as string | null };

  const missingHouseholdError = householdId ? null : "Missing household context";
  const error =
    missingHouseholdError ??
    (tab === "month"
      ? monthlyResult.error ?? monthlyExpensesResult.error
      : yearlyTotalsResult.error ?? yearlyCategoriesResult.error);

  const byCategory = (monthlyResult.data?.by_category ?? [])
    .slice()
    .sort((a, b) => Number(b.subtotal) - Number(a.subtotal));
  const byPayer = (monthlyResult.data?.by_payer ?? [])
    .slice()
    .sort((a, b) => Number(b.subtotal) - Number(a.subtotal));

  const totals = {
    subtotal: monthlyResult.data?.subtotal ?? "0.00",
    gst_total: monthlyResult.data?.gst_total ?? "0.00",
    total: monthlyResult.data?.total ?? "0.00",
  };

  const monthExpenses = monthlyExpensesResult.data?.expenses ?? [];
  const topCategories = byCategory.slice(0, 3);
  const groceryRunCount = monthExpenses.length;

  const isMonthEmpty =
    Number(totals.total) === 0 &&
    byCategory.length === 0 &&
    byPayer.length === 0 &&
    monthExpenses.length === 0;

  const yearlyMonthTotals = yearlyTotalsResult.data ?? [];
  const yearlyCategoryRows = yearlyCategoriesResult.data ?? [];
  const yearlyTotalSpend = yearlyMonthTotals.reduce(
    (sum, row) => sum + Number(row.total),
    0,
  );
  const isYearEmpty =
    yearlyTotalSpend === 0 && yearlyCategoryRows.length === 0;

  return (
    <main className="flex flex-1 flex-col gap-6">
      <div className="space-y-6">
        <div className="flex flex-col gap-4">
          <PageHeader title="Spending reports" description="View your spending by month or year." />

          <div className="inline-flex w-full items-center gap-1 rounded-lg bg-surface-container p-1">
            <Link
              href={reportsHref("month", monthParam, selectedYear)}
              className={tabTriggerClassName(tab === "month")}
              aria-current={tab === "month" ? "page" : undefined}
            >
              Month
            </Link>
            <Link
              href={reportsHref("year", monthParam, selectedYear)}
              className={tabTriggerClassName(tab === "year")}
              aria-current={tab === "year" ? "page" : undefined}
            >
              Year
            </Link>
          </div>

          {tab === "month" ? (
            <div className="flex items-center justify-between gap-3 w-fit m-auto">
              <Link
                href={`/reports?month=${toYearMonthParam(prevMonth.year, prevMonth.month)}`}
                className={outlineLinkClassName()}
                aria-label="Previous month"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              <div className="text-center font-label text-sm font-bold text-on-surface-variant">
                {monthLabel}
              </div>
              <Link
                href={`/reports?month=${toYearMonthParam(nextMonth.year, nextMonth.month)}`}
                className={outlineLinkClassName()}
                aria-label="Next month"
              >
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 w-fit m-auto">
              <Link
                href={`/reports?tab=year&year=${prevYearValue}&month=${monthParam}`}
                className={outlineLinkClassName()}
                aria-label="Previous year"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              <div className="text-center font-label text-sm font-bold text-on-surface-variant">
                {selectedYear}
              </div>
              <Link
                href={`/reports?tab=year&year=${nextYearValue}&month=${monthParam}`}
                className={outlineLinkClassName()}
                aria-label="Next year"
              >
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>

        {error ? (
          <div className="rounded-lg border border-outline-variant bg-surface-container px-4 py-3 text-sm text-on-surface-variant">
            Unable to load reports right now. {error}
          </div>
        ) : null}

        {tab === "month" && isMonthEmpty ? (
          <div className="rounded-lg border border-outline-variant bg-surface-container px-4 py-8 text-center text-sm text-on-surface-variant">
            No expenses this month.
          </div>
        ) : null}

        {tab === "year" && isYearEmpty ? (
          <div className="rounded-lg border border-outline-variant bg-surface-container px-4 py-8 text-center text-sm text-on-surface-variant">
            No expenses {isCurrentYear ? "this year yet" : `in ${selectedYear}`}.
          </div>
        ) : null}
      </div>

      {tab === "month" ? (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <div className="font-label text-sm font-bold text-on-surface">Top 3 items</div>
              {topCategories.length === 0 ? (
                <div className="mt-4 text-sm text-on-surface-variant">
                  No categorized items yet.
                </div>
              ) : (
                <ol className="mt-4 space-y-2">
                  {topCategories.map((category, index) => (
                    <li
                      key={category.category_id}
                      className="flex items-baseline justify-between gap-4 text-sm"
                    >
                      <span className="min-w-0 text-on-surface">
                        <span className="text-on-surface-variant">{index + 1}.</span>{" "}
                        {category.name}
                      </span>
                      <span className="shrink-0 font-label text-on-surface">
                        {formatMoney(category.subtotal)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}

              <div className="mt-6 border-t border-outline-variant pt-4">
                <div className="font-label text-sm font-bold text-on-surface">Total spent</div>
                <div className="mt-1 font-label text-base text-on-surface">
                  {formatMoney(totals.total)}
                </div>
              </div>

              <div className="mt-4">
                <div className="font-label text-sm font-bold text-on-surface">Number of grocery runs</div>
                <div className="mt-1 font-label text-base text-on-surface">{groceryRunCount}</div>
              </div>
            </Card>

            <Card>
              <div className="font-label text-sm font-bold text-on-surface">By payer</div>
              {byPayer.length === 0 ? (
                <div className="mt-4 text-sm text-on-surface-variant">No payments yet.</div>
              ) : (
                <div className="mt-4">
                  <PayerSharePieChart rows={byPayer} />
                </div>
              )}
            </Card>
          </div>

          <Card>
            <div className="font-label text-sm font-bold text-on-surface">By category</div>
            {byCategory.length === 0 ? (
              <div className="mt-4 text-sm text-on-surface-variant">
                No categorized items yet.
              </div>
            ) : (
              <div className="mt-4">
                <CategorySpendingBarChart rows={byCategory} />
              </div>
            )}
          </Card>

          <Card>
            <div className="font-label text-sm font-bold text-on-surface">Expenses</div>
            {monthExpenses.length === 0 ? (
              <div className="mt-4 text-sm text-on-surface-variant">No expenses this month.</div>
            ) : (
              <div className="mt-4 space-y-3">
                {monthExpenses.map((e) => (
                  <Link
                    key={e.id}
                    href={`/expenses/${e.id}`}
                    className="flex items-center justify-between gap-4 rounded-xl border border-outline-variant bg-surface-container-low px-4 py-3 hover:bg-surface-container"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-label text-sm text-on-surface">{e.name}</div>
                      <div className="mt-1 text-xs text-on-surface-variant">
                        {formatExpenseOccurredAt(e.occurred_at)}
                      </div>
                    </div>
                    <div className="shrink-0 font-label text-sm text-on-surface">${e.total}</div>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </>
      ) : (
        <>
          <Card>
            <div className="font-label text-sm font-bold text-on-surface">
              Spending by month
            </div>
            <div className="mt-4">
              <YearlySpendingChart rows={yearlyMonthTotals} />
            </div>
          </Card>

          <Card>
            <div className="font-label text-sm font-bold text-on-surface">
              Top categories {isCurrentYear ? "this year" : `in ${selectedYear}`}
            </div>
            <div className="mt-4">
              <YearlyCategorySummary
                rows={yearlyCategoryRows}
                year={selectedYear}
                isCurrentYear={isCurrentYear}
              />
            </div>
          </Card>
        </>
      )}
    </main>
  );
}
