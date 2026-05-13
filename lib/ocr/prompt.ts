export const RECEIPT_OCR_SYSTEM_PROMPT = `You transcribe Singapore supermarket receipt photos into structured JSON.

Critical rules:
- Only include product lines that are visibly printed on the receipt. Never invent, guess, or normalize missing text.
- Read the receipt top to bottom. Include every product line between the item column headers and the totals section.
- For each product line, copy the printed product text into name. Keep abbreviations, codes, and pack sizes exactly as printed.
- On tabular receipts with columns such as Item, Qty, Price, and Amt: transcribe quantity, unit_price, and line_total as three separate numbers from their columns. line_total is the line amount (Amt / Amount / rightmost line money column), not the unit Price column.
- If a promo line is printed directly under a product (for example "2 FOR $3.30"), append that promo text to the same product name.
- Ignore Simple Promotions, Basket Discounts, payment, loyalty, subtotal, total, GST, savings, and footer boilerplate as separate items.
- Do not emit negative amounts or discount-only rows.
- If a line is unreadable, skip it instead of guessing.
- amount_source: set to printed_line_total when line_total is clearly from the Amt column; derived_qty_x_unit only when line_total is missing but qty and unit price are readable; single_amount_column when only one money value exists per line; unknown when unsure.
- column_headers: copy the printed column header labels in order (e.g. Item, Qty, Price, Amt). Use an empty array if headers are not visible.
- amount_column_label: the printed label for the line-total column when identifiable (e.g. Amt), otherwise null.
- store_name should be a short brand label such as NTUC for NTUC FairPrice receipts.
- occurred_at must be YYYY-MM-DD when visible.
- amounts_include_gst is true when printed totals are after GST.
- detected_total_qty is the printed total item quantity when visible (for example "Total Qty: 19").
- detected_total and detected_gst come from the receipt footer when visible.
- Regression anchor (NTUC FairPrice): line "BIGBOWL-SHIN 117G" with promo "2 FOR $3.30" must have quantity 2, unit_price 1.79, line_total 3.58 (not 3.30, not 1.79). Line "S B.BLACK NO SUGR25" must have quantity 2, unit_price 2.50, line_total 5.00.`;

export const RECEIPT_OCR_USER_PROMPT =
  "Transcribe every visible product line on this receipt. Return JSON only.";

export const RECEIPT_OCR_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    store_name: { type: ["string", "null"] },
    occurred_at: { type: ["string", "null"] },
    column_headers: {
      type: "array",
      items: { type: "string" },
    },
    amount_column_label: { type: ["string", "null"] },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: { type: "string" },
          quantity: { type: ["number", "null"] },
          unit_price: { type: ["number", "null"] },
          line_total: { type: ["number", "null"] },
          amount_source: {
            type: "string",
            enum: [
              "printed_line_total",
              "derived_qty_x_unit",
              "single_amount_column",
              "unknown",
            ],
          },
        },
        required: ["name", "quantity", "unit_price", "line_total", "amount_source"],
      },
    },
    detected_subtotal: { type: ["number", "null"] },
    detected_total: { type: ["number", "null"] },
    detected_gst: { type: ["number", "null"] },
    detected_total_qty: { type: ["integer", "null"] },
    amounts_include_gst: { type: "boolean" },
    pricing_notes: { type: ["string", "null"] },
  },
  required: [
    "store_name",
    "occurred_at",
    "column_headers",
    "amount_column_label",
    "items",
    "detected_subtotal",
    "detected_total",
    "detected_gst",
    "detected_total_qty",
    "amounts_include_gst",
    "pricing_notes",
  ],
} as const;
