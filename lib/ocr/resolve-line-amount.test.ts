import { describe, expect, it } from "vitest";

import { resolveLineAmount } from "@/lib/ocr/resolve-line-amount";

describe("resolveLineAmount", () => {
  it("uses printed line total when qty and unit match (FairPrice BIGBOWL)", () => {
    const r = resolveLineAmount({
      name: "BIGBOWL-SHIN 117G 2 FOR $3.30",
      quantity: 2,
      unit_price: 1.79,
      line_total: 3.58,
    });
    expect(r).toEqual({
      ok: true,
      amount: 3.58,
      source: "printed_line_total",
    });
  });

  it("uses printed line total for S B.BLACK row", () => {
    const r = resolveLineAmount({
      name: "S B.BLACK NO SUGR25",
      quantity: 2,
      unit_price: 2.5,
      line_total: 5,
    });
    expect(r).toEqual({ ok: true, amount: 5, source: "printed_line_total" });
  });

  it("drops when line_total conflicts with qty x unit_price", () => {
    const r = resolveLineAmount({
      name: "X",
      quantity: 2,
      unit_price: 1.79,
      line_total: 3.5,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("line_total_qty_unit_mismatch");
  });

  it("derives amount when line_total is missing and qty x unit is valid", () => {
    const r = resolveLineAmount({
      name: "Y",
      quantity: 2,
      unit_price: 2.5,
      line_total: null,
    });
    expect(r).toEqual({ ok: true, amount: 5, source: "derived_qty_x_unit" });
  });

  it("single-column: only line_total with no qty or unit", () => {
    const r = resolveLineAmount({
      name: "Z",
      quantity: null,
      unit_price: null,
      line_total: 4.62,
    });
    expect(r).toEqual({
      ok: true,
      amount: 4.62,
      source: "single_amount_column",
    });
  });

  it("drops when only qty and unit_price but no line_total and product invalid", () => {
    const r = resolveLineAmount({
      name: "Bad",
      quantity: 2,
      unit_price: -1,
      line_total: null,
    });
    expect(r.ok).toBe(false);
  });

  it("drops when insufficient money fields", () => {
    const r = resolveLineAmount({
      name: "Empty",
      quantity: null,
      unit_price: null,
      line_total: null,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("insufficient_money_fields");
  });
});
