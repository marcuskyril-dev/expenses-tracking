"use client";

import { useMemo, useState, useTransition } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod/v4";
import { zodResolver } from "@hookform/resolvers/zod";
import { Calendar, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Category } from "@/lib/supabase/categories";
import { updateExpenseWithItems } from "@/lib/actions/expenses";

const UNCATEGORIZED_VALUE = "__uncategorized__";

const itemSchema = z.object({
  name: z.string().min(1, "Item name is required"),
  amount: z.string().refine(
    (val) => {
      const n = parseFloat(val);
      return !Number.isNaN(n) && n > 0;
    },
    { message: "Must be a positive number" },
  ),
  categoryId: z.string().optional(),
});

const formSchema = z.object({
  paidByMemberId: z.string().min(1, "Payer is required"),
  expenseName: z.string().min(1, "Expense name is required"),
  date: z.string().min(1, "Date is required"),
  notes: z.string().optional(),
  items: z.array(itemSchema).min(1, "At least one item is required"),
});

type FormValues = z.infer<typeof formSchema>;

export type ExpenseDetailEditorItem = {
  id: string;
  name: string;
  amount: string;
  category_id: string | null;
};

export type ExpenseDetailEditorExpense = {
  id: string;
  name: string;
  notes: string | null;
  paid_by: string;
  occurred_at: string;
  expense_items: ExpenseDetailEditorItem[];
};

export type ExpenseDetailEditorMember = {
  id: string;
  display_name: string;
};

type Props = {
  expense: ExpenseDetailEditorExpense;
  members: ExpenseDetailEditorMember[];
  categories: Category[];
};

export function ExpenseDetailEditor({ expense, members, categories }: Props) {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const defaultValues = useMemo<FormValues>(
    () => ({
      paidByMemberId: expense.paid_by,
      expenseName: expense.name,
      date: expense.occurred_at.slice(0, 10),
      notes: expense.notes ?? "",
      items: (expense.expense_items ?? []).map((it) => ({
        name: it.name ?? "",
        amount: it.amount != null ? String(it.amount) : "",
        categoryId: it.category_id ?? undefined,
      })),
    }),
    [expense],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    defaultValues,
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
    setValue,
    watch,
  } = form;

  const watchedValues = watch();
  const hasErrors = Object.keys(errors).length > 0;
  const canSubmit = isDirty && !hasErrors && !isPending;
  const isSaving = isPending;

  function onSubmit(values: FormValues) {
    setSubmitError(null);
    startTransition(async () => {
      const result = await updateExpenseWithItems({
        expenseId: expense.id,
        expenseName: values.expenseName,
        date: values.date,
        notes: values.notes,
        paidByMemberId: values.paidByMemberId,
        items: values.items,
      });
      if (result.error) {
        setSubmitError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <Card className="p-4 sm:p-6">
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="flex flex-col gap-1.5 lg:col-span-4">
            <Label>Payer</Label>
            <Select
              disabled={isSaving}
              value={watchedValues.paidByMemberId || undefined}
              onValueChange={(val) =>
                setValue("paidByMemberId", val, { shouldValidate: true, shouldDirty: true })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select payer" />
              </SelectTrigger>
              <SelectContent>
                {members.length === 0 ? (
                  <SelectItem value="__none" disabled>
                    No members available
                  </SelectItem>
                ) : (
                  members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.display_name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            {errors.paidByMemberId && (
              <p className="text-xs text-error">{errors.paidByMemberId.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 lg:col-span-5">
            <Label htmlFor="expenseName">Expense name</Label>
            <Input
              id="expenseName"
              placeholder="e.g. Trip to NTUC"
              disabled={isSaving}
              {...register("expenseName")}
            />
            {errors.expenseName && (
              <p className="text-xs text-error">{errors.expenseName.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 lg:col-span-3">
            <Label htmlFor="date">Date</Label>
            <div className="relative">
              <Input
                id="date"
                type="date"
                disabled={isSaving}
                className="pr-10 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:top-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-10 [&::-webkit-calendar-picker-indicator]:opacity-0"
                {...register("date")}
              />
              <Calendar
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                aria-hidden="true"
              />
            </div>
            {errors.date && (
              <p className="text-xs text-error">{errors.date.message}</p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="notes">Notes (optional)</Label>
          <Textarea id="notes" placeholder="Add notes…" disabled={isSaving} {...register("notes")} />
        </div>

        <div className="flex flex-col gap-3">
          <div className="font-label text-sm font-bold text-on-surface">Items</div>

          <div className="rounded-lg border border-outline-variant/60 bg-surface-container-low p-4 flex flex-col gap-4">
            {fields.map((field, index) => (
              <div key={field.id} className="rounded-lg">
                <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr_auto]">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`items.${index}.name`}>Name</Label>
                    <Input
                      id={`items.${index}.name`}
                      placeholder="Item name"
                      disabled={isSaving}
                      {...register(`items.${index}.name`)}
                    />
                    {errors.items?.[index]?.name && (
                      <p className="text-xs text-error">
                        {errors.items[index].name.message}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`items.${index}.amount`}>Cost</Label>
                    <Input
                      id={`items.${index}.amount`}
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="0.00"
                      className="w-24"
                      disabled={isSaving}
                      {...register(`items.${index}.amount`, {
                        setValueAs: (value) =>
                          value === "" || value == null ? "" : String(value),
                      })}
                    />
                    {errors.items?.[index]?.amount && (
                      <p className="text-xs text-error">
                        {errors.items[index].amount.message}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    <Label>Category</Label>
                    <Select
                      disabled={isSaving}
                      value={form.watch(`items.${index}.categoryId`) || undefined}
                      onValueChange={(val) =>
                        setValue(
                          `items.${index}.categoryId`,
                          val === UNCATEGORIZED_VALUE ? undefined : val,
                          {
                            shouldValidate: true,
                            shouldDirty: true,
                          },
                        )
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={UNCATEGORIZED_VALUE}>Uncategorized</SelectItem>
                        {categories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            <span className="flex items-center gap-1.5">
                              <span aria-hidden>{cat.icon}</span>
                              {cat.name}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="p-0 text-error hover:text-error/80"
                      disabled={isSaving}
                      onClick={() => remove(index)}
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="self-start gap-1.5"
            disabled={isSaving}
            onClick={() => append({ name: "", amount: "", categoryId: undefined })}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Add another item</span>
          </Button>

          {errors.items?.root && (
            <p className="text-xs text-error">{errors.items.root.message}</p>
          )}
        </div>

        {submitError && <p className="text-xs text-error">{submitError}</p>}

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button type="submit" disabled={!canSubmit}>
            {isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

