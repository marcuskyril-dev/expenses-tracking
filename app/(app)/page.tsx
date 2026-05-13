import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AddExpenseDialog } from "@/components/expenses/add-expense-dialog";
import { DashboardMonthSpendRow } from "@/components/expenses/dashboard-month-spend-row";
import { getCategories } from "@/lib/supabase/categories";
import { cookies } from "next/headers";
import { getDashboardData } from "@/lib/supabase/dashboard";
import { getMonthlySummary } from "@/lib/supabase/reports";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentHouseholdMember, getHouseholdMembers } from "@/lib/supabase/settings";
import { currentYearMonth, prevYearMonth } from "@/lib/utils/month";
import { formatExpenseOccurredAt } from "@/lib/utils/human-date";

export default async function Home() {
  const categories = await getCategories();
  const householdId = (await cookies()).get("household_id")?.value ?? null;
  const { year, month } = currentYearMonth();

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const member = user?.id
    ? await getCurrentHouseholdMember({ userId: user.id })
    : { data: null, error: null };

  const effectiveHouseholdId = member.data?.household_id ?? householdId;
  const membersList = effectiveHouseholdId
    ? (await getHouseholdMembers({ householdId: effectiveHouseholdId })).data
    : [];

  const addExpenseMembers = membersList.map((m) => ({
    id: m.id,
    display_name: m.display_name,
  }));
  const defaultPaidByMemberId = member.data?.id ?? "";

  const dashboard = householdId
    ? await getDashboardData({ householdId, year, month, limit: 6 })
    : { data: null, error: "Missing household context" };

  const month1 = prevYearMonth(year, month);
  const month2 = prevYearMonth(month1.year, month1.month);
  const lastThreeMonths = [
    { year, month },
    { year: month1.year, month: month1.month },
    { year: month2.year, month: month2.month },
  ] as const;

  const monthlySummaries = householdId
    ? await Promise.all(
      lastThreeMonths.map((ym) =>
        getMonthlySummary({ householdId, year: ym.year, month: ym.month }),
      ),
    )
    : lastThreeMonths.map(() => ({ data: null, error: "Missing household context" as const }));

  const hasExpenses = (dashboard.data?.expenses.length ?? 0) > 0;

  return (
    <main className="flex flex-1 flex-col gap-6">
      {!hasExpenses ? (
        <Card className="relative border-dashed border-outline px-6 py-10">
          <div className="max-w-xl">
            <div className="font-display text-2xl font-bold text-on-surface">
              No expenses yet
            </div>
            <div className="mt-2 text-sm text-on-surface-variant">
              Add your first grocery trip. SnackMoney is built around multi-item
              expenses with per-item categories.
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3">
            <AddExpenseDialog
              categories={categories}
              members={addExpenseMembers}
              defaultPaidByMemberId={defaultPaidByMemberId}
            >
              <Button className="gap-1.5">
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>New expense</span>
              </Button>
            </AddExpenseDialog>
          </div>
          <Link
            href="/reports"
            className="text-sm text-on-surface-variant hover:text-on-surface absolute right-8 top-8"
          >
            View reports
          </Link>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <div className="font-label text-sm font-bold text-on-surface">
                Last 3 months
              </div>

              <Link
                href={`/reports?tab=year&year=${year}`}
                className="text-sm text-on-surface-variant hover:text-on-surface"
              >
                View All
              </Link>
            </div>

            {lastThreeMonths.map((ym, i) => {
              const summary = monthlySummaries[i];
              return (
                <DashboardMonthSpendRow
                  key={`${ym.year}-${ym.month}`}
                  year={ym.year}
                  month={ym.month}
                  total={summary?.data?.total ?? "0.00"}
                  error={summary?.error ?? null}
                />
              );
            })}


          </div>



          {dashboard.error ? (
            <div className="text-xs text-on-primary-container/80">{dashboard.error}</div>
          ) : null}

          <div className="lg:col-span-7">
            <div className="flex items-center justify-between">
              <div className="font-label text-sm font-bold text-on-surface">
                Recent Expenses
              </div>
              <Link
                href="/reports"
                className="text-sm text-on-surface-variant hover:text-on-surface"
              >
                View All
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {(dashboard.data?.expenses ?? []).map((e) => (
                <Link
                  key={e.id}
                  href={`/expenses/${e.id}`}
                  className="flex items-center justify-between gap-4 rounded-xl border border-outline-variant bg-surface-container-low px-4 py-3 hover:bg-surface-container"
                >
                  <div className="min-w-0">
                    <div className="truncate font-label text-sm text-on-surface">
                      {e.name}
                    </div>
                    <div className="mt-1 text-xs text-on-surface-variant">
                      {formatExpenseOccurredAt(e.occurred_at)}
                    </div>
                  </div>
                  <div className="shrink-0 font-label text-sm text-on-surface">
                    ${e.total}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
