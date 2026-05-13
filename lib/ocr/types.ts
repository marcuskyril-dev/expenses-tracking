export type OcrReceiptItem = {
  name: string;
  amount: string;
};

export type OcrReceiptResult = {
  storeName: string | null;
  occurredAt: string | null;
  items: OcrReceiptItem[];
  detectedSubtotal: string | null;
  detectedTotal: string | null;
  detectedGst: string | null;
  amountsIncludeGst: boolean;
  pricingNotes: string | null;
  warnings: string[];
};

export type OcrApiErrorCode =
  | "not_authenticated"
  | "no_household"
  | "invalid_image"
  | "limit_reached"
  | "usage_unavailable"
  | "ocr_failed"
  | "ocr_empty";
