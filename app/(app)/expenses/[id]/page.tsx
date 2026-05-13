import { PageHeader } from "@/components/ui/page-header";
import { ExpenseDetailEditor } from "@/components/expenses/expense-detail-editor";
import { DeleteExpenseButton } from "@/components/expenses/delete-expense-button";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCategories } from "@/lib/supabase/categories";
import { cookies } from "next/headers";
import { getHouseholdMembers } from "@/lib/supabase/settings";

export default async function ExpenseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  const householdId = (await cookies()).get("household_id")?.value ?? null;
  const categories = await getCategories();

  const { data: expenseRow, error: expenseError } = await supabase
    .from("expenses")
    .select("id, name, notes, paid_by, occurred_at, expense_items(id, name, amount, category_id, sort_order)")
    .eq("id", id)
    .maybeSingle();

  const expense = (expenseRow as unknown) as
    | {
      id: string;
      name: string;
      notes: string | null;
      paid_by: string;
      occurred_at: string;
      expense_items: Array<{
        id: string;
        name: string;
        amount: string;
        category_id: string | null;
        sort_order: number;
      }>;
    }
    | null;

  const members =
    householdId ? await getHouseholdMembers({ householdId }) : { data: [], error: "missing_household_context" };

  const sortedItems = (expense?.expense_items ?? [])
    .slice()
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  return (
    <main className="flex flex-1 flex-col">
      <div className="flex items-start justify-between">
        <PageHeader title={expense?.name?.trim() || "Expense"} description={`ID: ${id}`} />
        {expense && !expenseError ? (
          <DeleteExpenseButton
            expenseId={expense.id}
            expenseName={expense.name.trim() || "Expense"}
          />
        ) : null}
      </div>

      <div className="mt-6">
        {expenseError ? (
          <div className="text-sm text-error">{expenseError.message}</div>
        ) : !expense ? (
          <div className="text-sm text-on-surface-variant">Expense not found.</div>
        ) : (
          <ExpenseDetailEditor
            expense={{ ...expense, expense_items: sortedItems }}
            members={members.data.map((m) => ({ id: m.id, display_name: m.display_name }))}
            categories={categories}
          />
        )}
      </div>
    </main>
  );
}
