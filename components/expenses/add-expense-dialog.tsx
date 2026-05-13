"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { z } from "zod/v4";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Calendar, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Category } from "@/lib/supabase/categories";
import { createExpenseWithItems } from "@/lib/actions/expenses";
import type { OcrReceiptResult } from "@/lib/ocr/types";
import { ReceiptScanPanel } from "@/components/expenses/receipt-scan-panel";

const UNCATEGORIZED_VALUE = "__uncategorized__";

const itemSchema = z.object({
  name: z.string().min(1, "Item name is required"),
  amount: z.string().refine(
    (val) => {
      const n = parseFloat(val);
      return !isNaN(n) && n > 0;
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

export type AddExpenseMember = {
  id: string;
  display_name: string;
};

export type AddExpenseResult = {
  expenseName: string;
  date: string;
  notes?: string;
  paidByMemberId: string;
  items: Array<{
    name: string;
    amount: string;
    categoryId?: string;
  }>;
};

type Props = {
  categories: Category[];
  members: AddExpenseMember[];
  defaultPaidByMemberId: string;
  onSubmit?: (values: AddExpenseResult) => void;
  children?: ReactNode;
};

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function AddExpenseDialog({
  categories,
  members,
  defaultPaidByMemberId,
  onSubmit,
  children,
}: Props) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("manual");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isScanProcessing, setIsScanProcessing] = useState(false);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [ocrReviewMessage, setOcrReviewMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const emptyValues = (): FormValues => ({
    paidByMemberId: defaultPaidByMemberId,
    expenseName: "",
    date: todayISO(),
    notes: "",
    items: [],
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    defaultValues: emptyValues(),
  });

  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    reset,
    watch,
    getValues,
  } = form;

  const watchedValues = watch();
  const hasPayer = !!watchedValues.paidByMemberId?.trim();
  const hasExpenseName = !!watchedValues.expenseName?.trim();
  const hasDate = !!watchedValues.date;
  const hasItems = fields.length > 0;
  const allItemsComplete =
    hasItems &&
    (watchedValues.items ?? []).every(
      (item) =>
        item.name?.trim() &&
        !isNaN(parseFloat(item.amount)) &&
        parseFloat(item.amount) > 0,
    );
  const hasErrors = Object.keys(errors).length > 0;
  const canSubmit =
    hasPayer &&
    hasExpenseName &&
    hasDate &&
    allItemsComplete &&
    !hasErrors &&
    !isPending;
  const isSaving = isPending;
  const isBusy = isSaving || isScanProcessing;

  function clearReceiptPreview() {
    if (receiptPreviewUrl) {
      URL.revokeObjectURL(receiptPreviewUrl);
    }
    setReceiptPreviewUrl(null);
  }

  function handleReceiptParsed(result: OcrReceiptResult, previewUrl: string) {
    setScanError(null);
    clearReceiptPreview();

    const ocrItems = result.items.map((item) => ({
      name: item.name,
      amount: item.amount,
      categoryId: undefined,
    }));

    const warningText = result.warnings.join(" ");
    const pricingNote = result.pricingNotes?.trim();
    const reviewParts = [
      "Review scanned items before saving.",
      warningText || null,
      pricingNote || null,
    ].filter(Boolean);

    startTransition(() => {
      const nextValues: FormValues = {
        paidByMemberId: getValues("paidByMemberId") || defaultPaidByMemberId,
        expenseName: result.storeName?.trim() || "Receipt",
        date: result.occurredAt ?? todayISO(),
        notes: getValues("notes") ?? "",
        items: ocrItems,
      };

      reset(nextValues);
      replace(ocrItems);
      setReceiptPreviewUrl(previewUrl);
      setOcrReviewMessage(reviewParts.join(" "));
      setActiveTab("manual");
    });
  }

  function handleReceiptError(message: string) {
    setScanError(message);
  }

  function handleFormSubmit(values: FormValues) {
    setSubmitError(null);

    if (onSubmit) {
      onSubmit(values);
      reset(emptyValues());
      setOpen(false);
      return;
    }

    startTransition(async () => {
      const result = await createExpenseWithItems(values);
      if (result.error) {
        setSubmitError(result.error);
      } else {
        reset(emptyValues());
        setOcrReviewMessage(null);
        clearReceiptPreview();
        setOpen(false);
        router.refresh();
      }
    });
  }

  function handleOpenChange(next: boolean) {
    if (isBusy) return;
    setOpen(next);
    reset(emptyValues());
    setActiveTab("manual");
    setSubmitError(null);
    setScanError(null);
    setOcrReviewMessage(null);
    clearReceiptPreview();
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {children ?? (
          <Button className="gap-1.5">
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>New expense</span>
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add expense</DialogTitle>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(value) => {
            if (isBusy) return;
            setActiveTab(value);
          }}
        >
          <TabsList>
            <TabsTrigger value="scan" disabled={isBusy}>
              Scan Receipt
            </TabsTrigger>
            <TabsTrigger value="manual" disabled={isBusy}>
              Manual Entry
            </TabsTrigger>
          </TabsList>

          <TabsContent value="scan">
            <ReceiptScanPanel
              disabled={isBusy}
              onParsed={handleReceiptParsed}
              onError={handleReceiptError}
              onProcessingChange={setIsScanProcessing}
            />
            {scanError && <p className="mt-3 text-xs text-error">{scanError}</p>}
          </TabsContent>

          <TabsContent value="manual">
            <form
              onSubmit={handleSubmit(handleFormSubmit)}
              className="flex flex-col gap-5"
            >
              {ocrReviewMessage && (
                <div className="rounded-lg border border-outline-variant/60 bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant">
                  {ocrReviewMessage}
                </div>
              )}

              {receiptPreviewUrl && (
                <div className="flex justify-center">
                  <img
                    src={receiptPreviewUrl}
                    alt="Scanned receipt preview"
                    className="max-h-40 rounded-lg border border-outline-variant/60 object-contain"
                  />
                </div>
              )}

              <div className="grid gap-4 lg:grid-cols-12">
                <div className="flex flex-col gap-1.5 lg:col-span-4">
                  <Label>Payer</Label>
                  <Select
                    disabled={isSaving}
                    value={watchedValues.paidByMemberId || undefined}
                    onValueChange={(val) =>
                      setValue("paidByMemberId", val, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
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

              {!hasItems ? (
                <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-outline-variant px-6 py-8 text-center">
                  <p className="text-sm text-on-surface-variant">No items added yet</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    disabled={isSaving}
                    onClick={() =>
                      append({ name: "", amount: "", categoryId: undefined })
                    }
                  >
                    <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Add first item</span>
                  </Button>
                </div>
              ) : (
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
                              {...register(`items.${index}.amount`)}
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
                                {categories.length === 0 ? (
                                  <SelectItem value="__none_cat" disabled>
                                    No categories available
                                  </SelectItem>
                                ) : (
                                  <>
                                    <SelectItem value={UNCATEGORIZED_VALUE}>
                                      Uncategorized
                                    </SelectItem>
                                    {categories.map((cat) => (
                                      <SelectItem key={cat.id} value={cat.id}>
                                        <span className="flex items-center gap-1.5">
                                          <span aria-hidden>{cat.icon}</span>
                                          {cat.name}
                                        </span>
                                      </SelectItem>
                                    ))}
                                  </>
                                )}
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
                    onClick={() =>
                      append({ name: "", amount: "", categoryId: undefined })
                    }
                  >
                    <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Add another item</span>
                  </Button>
                </div>
              )}

              {errors.items?.root && (
                <p className="text-xs text-error">{errors.items.root.message}</p>
              )}

              {submitError && <p className="text-xs text-error">{submitError}</p>}

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSaving}
                  onClick={() => handleOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={!canSubmit}>
                  {isPending ? "Saving…" : "Add Expense"}
                </Button>
              </div>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
