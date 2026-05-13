import { z } from "zod/v4";

import { OCR_MAX_ITEMS } from "@/lib/ocr/limits";
import { normalizeStoreName } from "@/lib/ocr/normalize-store-name";
import type { OcrReceiptResult } from "@/lib/ocr/types";
import { resolveLineAmount } from "@/lib/ocr/resolve-line-amount";

const flexibleNumber = z.union([z.number(), z.string(), z.null()]);

const modelItemSchema = z.object({
  name: z.string(),
  quantity: flexibleNumber.optional(),
  unit_price: flexibleNumber.optional(),
  line_total: flexibleNumber.optional(),
  amount_source: z.string().optional(),
});

export const modelResponseSchema = z.object({
  store_name: z.string().nullable().optional(),
  occurred_at: z.string().nullable().optional(),
  column_headers: z.array(z.string()).optional().default([]),
  amount_column_label: z.string().nullable().optional(),
  items: z.array(modelItemSchema).default([]),
  detected_subtotal: z.union([z.number(), z.string(), z.null()]).optional(),
  detected_total: z.union([z.number(), z.string(), z.null()]).optional(),
  detected_gst: z.union([z.number(), z.string(), z.null()]).optional(),
  detected_total_qty: z.union([z.number(), z.string(), z.null()]).optional(),
  amounts_include_gst: z.boolean().optional(),
  pricing_notes: z.string().nullable().optional(),
});

export function parseMoney(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  const parsed = Number.parseFloat(String(value).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

export function parsePositiveQuantity(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }

  const trimmed = String(value).trim();
  if (!trimmed || trimmed === "-") return null;

  const parsed = Number.parseFloat(trimmed.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function formatMoney(value: number): string {
  return value.toFixed(2);
}

export function normalizeOccurredAt(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) return trimmed;

  const dmyMatch = trimmed.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
  }

  const slashMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{2,4})$/);
  if (slashMatch) {
    const year =
      slashMatch[3].length === 2 ? `20${slashMatch[3]}` : slashMatch[3];
    return `${year}-${slashMatch[2]}-${slashMatch[1]}`;
  }

  return null;
}

function buildTotalWarnings(
  items: OcrReceiptResult["items"],
  detectedSubtotal: string | null,
  detectedTotal: string | null,
): string[] {
  const warnings: string[] = [];
  const itemSum = items.reduce((sum, item) => sum + Number.parseFloat(item.amount), 0);

  const compareTo = detectedTotal ?? detectedSubtotal;
  if (compareTo) {
    const target = Number.parseFloat(compareTo);
    if (target > 0) {
      const delta = Math.abs(itemSum - target) / target;
      if (delta > 0.3) {
        warnings.push(
          "Scanned item amounts differ from the receipt total. Review discounts and promos before saving.",
        );
      } else if (delta > 0.01) {
        warnings.push(
          "Item subtotal does not exactly match the receipt total. Basket discounts or promos may explain the difference.",
        );
      }
    }
  }

  return warnings;
}

function buildCoverageWarnings(
  itemCount: number,
  detectedTotalQty: number | null,
): string[] {
  if (detectedTotalQty === null || detectedTotalQty <= 0) {
    return [];
  }

  if (itemCount < detectedTotalQty) {
    return [
      `Only ${itemCount} of about ${detectedTotalQty} receipt lines were captured. Review against the photo and add missing items manually.`,
    ];
  }

  return [];
}

function buildDropWarnings(rawCount: number, dropped: number): string[] {
  if (dropped <= 0 || rawCount <= 0) {
    return [];
  }

  const messages: string[] = [
    `${dropped} line(s) were skipped (unreadable amounts or Price/Amt mismatch). Add them manually if needed.`,
  ];

  if (dropped / rawCount > 0.3) {
    messages.push(
      "Many receipt lines were skipped. Try a clearer photo or add missing items manually.",
    );
  }

  return messages;
}

export function normalizeItems(
  rawItems: z.infer<typeof modelResponseSchema>["items"],
  warnings: string[],
): OcrReceiptResult["items"] {
  const normalized: OcrReceiptResult["items"] = [];
  let dropped = 0;

  for (const item of rawItems) {
    const name = item.name.trim();
    const quantity = parsePositiveQuantity(item.quantity);
    const unit_price = parseMoney(item.unit_price);
    const line_total = parseMoney(item.line_total);

    const resolved = resolveLineAmount({
      name,
      quantity,
      unit_price,
      line_total,
    });

    if (!resolved.ok) {
      dropped += 1;
      continue;
    }

    normalized.push({
      name,
      amount: formatMoney(resolved.amount),
    });

    if (normalized.length >= OCR_MAX_ITEMS) {
      break;
    }
  }

  const truncatedByCap = rawItems.length > normalized.length && normalized.length >= OCR_MAX_ITEMS;
  if (truncatedByCap) {
    warnings.push(
      `Only the first ${OCR_MAX_ITEMS} readable line items were returned. Add any missing items manually.`,
    );
  }

  warnings.push(...buildDropWarnings(rawItems.length, dropped));

  return normalized;
}

export function buildOcrReceiptResult(
  parsedModel: z.infer<typeof modelResponseSchema>,
  options: { truncated: boolean },
): OcrReceiptResult {
  const warnings: string[] = [];

  if (options.truncated) {
    warnings.push(
      "The scan response was truncated. Some receipt lines may be missing.",
    );
  }

  const items = normalizeItems(parsedModel.items, warnings);
  const detectedSubtotal = parseMoney(parsedModel.detected_subtotal);
  const detectedTotal = parseMoney(parsedModel.detected_total);
  const detectedGst = parseMoney(parsedModel.detected_gst);
  const detectedTotalQty = parseMoney(parsedModel.detected_total_qty);

  warnings.push(
    ...buildTotalWarnings(
      items,
      detectedSubtotal === null ? null : formatMoney(detectedSubtotal),
      detectedTotal === null ? null : formatMoney(detectedTotal),
    ),
  );

  warnings.push(
    ...buildCoverageWarnings(
      items.length,
      detectedTotalQty === null ? null : Math.round(detectedTotalQty),
    ),
  );

  return {
    storeName: normalizeStoreName(parsedModel.store_name),
    occurredAt: normalizeOccurredAt(parsedModel.occurred_at),
    items,
    detectedSubtotal: detectedSubtotal === null ? null : formatMoney(detectedSubtotal),
    detectedTotal: detectedTotal === null ? null : formatMoney(detectedTotal),
    detectedGst: detectedGst === null ? null : formatMoney(detectedGst),
    amountsIncludeGst: parsedModel.amounts_include_gst ?? true,
    pricingNotes: parsedModel.pricing_notes?.trim() || null,
    warnings,
  };
}
