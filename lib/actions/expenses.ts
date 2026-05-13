"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { normalize } from "@/lib/utils/normalize";

type ExpenseItemInput = {
  name: string;
  amount: string;
  categoryId?: string;
};

type CreateExpenseInput = {
  expenseName: string;
  date: string;
  notes?: string;
  paidByMemberId: string;
  items: ExpenseItemInput[];
};

type ActionResult<T> = { data: T | null; error: string | null };

export async function createExpenseWithItems(
  input: CreateExpenseInput,
): Promise<ActionResult<{ expenseId: string }>> {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) return { data: null, error: "not_authenticated" };

  const { data: member, error: memberError } = await supabase
    .from("household_members")
    .select("id, household_id")
    .eq("user_id", user.id)
    .single();

  if (memberError || !member) {
    return { data: null, error: "no_household" };
  }

  if (input.items.length === 0) {
    return { data: null, error: "no_items" };
  }

  const paidByMemberId = input.paidByMemberId.trim();
  if (!paidByMemberId) return { data: null, error: "missing_paid_by" };

  const { data: payerRow, error: payerError } = await supabase
    .from("household_members")
    .select("id")
    .eq("id", paidByMemberId)
    .eq("household_id", member.household_id)
    .maybeSingle();

  if (payerError) return { data: null, error: payerError.message };
  if (!payerRow) return { data: null, error: "invalid_paid_by" };

  const notes = input.notes?.trim() || null;

  const items = input.items.map((item, i) => ({
    name: item.name.trim(),
    normalized_name: normalize(item.name),
    amount: parseFloat(item.amount).toFixed(2),
    category_id: item.categoryId || null,
    sort_order: i,
  }));

  const { data, error } = await supabase.rpc("create_expense_with_items", {
    p_household_id: member.household_id,
    p_paid_by: paidByMemberId,
    p_occurred_at: input.date,
    p_gst_enabled: false,
    p_gst_rate: 0.09,
    p_name: input.expenseName.trim(),
    p_notes: notes,
    p_items: items,
  });

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: { expenseId: data as string }, error: null };
}

type UpdateExpenseItemInput = {
  id?: string;
  name: string;
  amount: string;
  categoryId?: string;
};

type UpdateExpenseInput = {
  expenseId: string;
  expenseName: string;
  date: string;
  notes?: string;
  paidByMemberId: string;
  items: UpdateExpenseItemInput[];
};

export async function updateExpenseWithItems(
  input: UpdateExpenseInput,
): Promise<ActionResult<{ expenseId: string }>> {
  try {
    const supabase = await createServerSupabaseClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) return { data: null, error: "not_authenticated" };

    const { data: member, error: memberError } = await supabase
      .from("household_members")
      .select("id, household_id")
      .eq("user_id", user.id)
      .single();

    if (memberError || !member) return { data: null, error: "no_household" };

    const expenseId = input.expenseId.trim();
    if (!expenseId) return { data: null, error: "missing_expense_id" };

    if (input.items.length === 0) {
      return { data: null, error: "no_items" };
    }

    const name = input.expenseName.trim();
    if (!name) return { data: null, error: "missing_expense_name" };

    const paidByMemberId = input.paidByMemberId.trim();
    if (!paidByMemberId) return { data: null, error: "missing_paid_by" };

    const notes = input.notes?.trim() || null;

    const date = input.date.trim();
    if (!date) return { data: null, error: "missing_date" };

    const { data: payerRow, error: payerError } = await supabase
      .from("household_members")
      .select("id")
      .eq("id", paidByMemberId)
      .eq("household_id", member.household_id)
      .maybeSingle();

    if (payerError) return { data: null, error: payerError.message };
    if (!payerRow) return { data: null, error: "invalid_paid_by" };

    const { data: expenseRow, error: expenseError } = await supabase
      .from("expenses")
      .select("id")
      .eq("id", expenseId)
      .eq("household_id", member.household_id)
      .maybeSingle();

    if (expenseError) return { data: null, error: expenseError.message };
    if (!expenseRow) return { data: null, error: "expense_not_found" };

    const { error: updateExpenseError } = await supabase
      .from("expenses")
      .update({
        name,
        notes,
        paid_by: paidByMemberId,
        occurred_at: date,
      })
      .eq("id", expenseId)
      .eq("household_id", member.household_id);

    if (updateExpenseError) return { data: null, error: updateExpenseError.message };

    const { error: deleteItemsError } = await supabase
      .from("expense_items")
      .delete()
      .eq("expense_id", expenseId);

    if (deleteItemsError) return { data: null, error: deleteItemsError.message };

    const items = input.items.map((item, i) => ({
      expense_id: expenseId,
      name: item.name.trim(),
      normalized_name: normalize(item.name),
      amount: parseFloat(item.amount).toFixed(2),
      category_id: item.categoryId || null,
      sort_order: i,
    }));

    const { error: insertItemsError } = await supabase.from("expense_items").insert(items);
    if (insertItemsError) return { data: null, error: insertItemsError.message };

    return { data: { expenseId }, error: null };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    return { data: null, error: message };
  }
}

type DeleteExpenseInput = {
  expenseId: string;
};

export async function deleteExpense(
  input: DeleteExpenseInput,
): Promise<ActionResult<{ expenseId: string }>> {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) return { data: null, error: "not_authenticated" };

  const { data: member, error: memberError } = await supabase
    .from("household_members")
    .select("id, household_id")
    .eq("user_id", user.id)
    .single();

  if (memberError || !member) return { data: null, error: "no_household" };

  const expenseId = input.expenseId.trim();
  if (!expenseId) return { data: null, error: "missing_expense_id" };

  const { data: expenseRow, error: expenseError } = await supabase
    .from("expenses")
    .select("id")
    .eq("id", expenseId)
    .eq("household_id", member.household_id)
    .maybeSingle();

  if (expenseError) return { data: null, error: expenseError.message };
  if (!expenseRow) return { data: null, error: "expense_not_found" };

  const { error: deleteError } = await supabase
    .from("expenses")
    .delete()
    .eq("id", expenseId)
    .eq("household_id", member.household_id);

  if (deleteError) return { data: null, error: deleteError.message };

  return { data: { expenseId }, error: null };
}
