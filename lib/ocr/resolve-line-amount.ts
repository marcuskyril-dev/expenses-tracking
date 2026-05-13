export type AmountSource = "printed_line_total" | "derived_qty_x_unit" | "single_amount_column";

const MONEY_TOLERANCE = 0.02;
const MAX_LINE_AMOUNT = 1000;

export type RawReceiptLineInput = {
  name: string;
  quantity: number | null;
  unit_price: number | null;
  line_total: number | null;
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function moneyDiff(a: number, b: number): number {
  return Math.abs(a - b);
}

function nearlyEqual(a: number, b: number): boolean {
  return moneyDiff(a, b) <= MONEY_TOLERANCE + 1e-9;
}

export function isValidLineMoney(n: number | null | undefined): n is number {
  if (n === null || n === undefined || !Number.isFinite(n)) return false;
  return n > 0 && n < MAX_LINE_AMOUNT;
}

function isPositiveQuantity(n: number | null | undefined): n is number {
  if (n === null || n === undefined || !Number.isFinite(n)) return false;
  return n > 0;
}

export function resolveLineAmount(
  line: RawReceiptLineInput,
): { ok: true; amount: number; source: AmountSource } | { ok: false; reason: string } {
  const name = line.name.trim();
  if (!name) {
    return { ok: false, reason: "empty_name" };
  }

  const lt = line.line_total;
  const q = line.quantity;
  const up = line.unit_price;

  const hasLineTotal = isValidLineMoney(lt);
  const hasQty = isPositiveQuantity(q);
  const hasUnit = isValidLineMoney(up);

  if (hasLineTotal) {
    const lineTotal = lt as number;

    if (hasQty && hasUnit) {
      const product = round2(q * up);
      if (!isValidLineMoney(product)) {
        return { ok: false, reason: "invalid_qty_x_unit" };
      }
      if (!nearlyEqual(lineTotal, product)) {
        return { ok: false, reason: "line_total_qty_unit_mismatch" };
      }
      return { ok: true, amount: lineTotal, source: "printed_line_total" };
    }

    const singleColumn = !hasQty && !hasUnit;
    return {
      ok: true,
      amount: lineTotal,
      source: singleColumn ? "single_amount_column" : "printed_line_total",
    };
  }

  if (hasQty && hasUnit) {
    const product = round2(q * up);
    if (!isValidLineMoney(product)) {
      return { ok: false, reason: "invalid_derived_product" };
    }
    return { ok: true, amount: product, source: "derived_qty_x_unit" };
  }

  return { ok: false, reason: "insufficient_money_fields" };
}
