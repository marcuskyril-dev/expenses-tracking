"use client";

import { useRef, useState } from "react";
import { FileText, Loader2, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { compressReceiptImage } from "@/lib/ocr/compress-receipt-image";
import type { OcrReceiptResult } from "@/lib/ocr/types";

function isOcrReceiptResult(value: unknown): value is OcrReceiptResult {
  if (typeof value !== "object" || value === null || !("items" in value)) {
    return false;
  }

  const items = value.items;
  if (!Array.isArray(items)) {
    return false;
  }

  return items.every(
    (item) =>
      typeof item === "object" &&
      item !== null &&
      "name" in item &&
      typeof item.name === "string" &&
      "amount" in item &&
      typeof item.amount === "string",
  );
}

type Props = {
  disabled?: boolean;
  onParsed: (result: OcrReceiptResult, previewUrl: string) => void;
  onError: (message: string) => void;
  onProcessingChange?: (processing: boolean) => void;
};

const ERROR_MESSAGES: Record<string, string> = {
  not_authenticated: "Sign in again to scan receipts.",
  no_household: "Join a household before scanning receipts.",
  invalid_image: "Use a JPEG, PNG, or WebP receipt photo under 2MB.",
  limit_reached:
    "You have reached today's scan limit (25 per day per person). Use manual entry or try again tomorrow.",
  usage_unavailable:
    "Receipt scan usage tracking is unavailable. Apply the latest database migration, then try again.",
  ocr_failed: "Could not read this receipt. Try a clearer photo or manual entry.",
  ocr_empty: "No line items were found. Try manual entry instead.",
  image_too_large: "This photo is too large after compression. Try another image.",
  canvas_unavailable: "This browser cannot prepare the image. Try manual entry.",
};

function errorMessage(code: string): string {
  return ERROR_MESSAGES[code] ?? ERROR_MESSAGES.ocr_failed;
}

export function ReceiptScanPanel({
  disabled = false,
  onParsed,
  onError,
  onProcessingChange,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file || disabled || isProcessing) {
      return;
    }

    setIsProcessing(true);
    onProcessingChange?.(true);

    try {
      const compressed = await compressReceiptImage(file);
      const response = await fetch("/api/ocr", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          imageBase64: compressed.base64,
          mimeType: compressed.mimeType,
        }),
      });

      const payload: unknown = await response.json();

      if (!response.ok) {
        const errorCode =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "ocr_failed";
        onError(errorMessage(errorCode));
        URL.revokeObjectURL(compressed.previewUrl);
        return;
      }

      if (!isOcrReceiptResult(payload)) {
        onError(errorMessage("ocr_failed"));
        URL.revokeObjectURL(compressed.previewUrl);
        return;
      }

      try {
        onParsed(payload, compressed.previewUrl);
      } catch {
        URL.revokeObjectURL(compressed.previewUrl);
        onError(errorMessage("ocr_failed"));
      }
    } catch {
      onError(errorMessage("ocr_failed"));
    } finally {
      setIsProcessing(false);
      onProcessingChange?.(false);
    }
  }

  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-outline-variant bg-surface-container px-6 py-12 text-center">
      <FileText className="h-10 w-10 text-on-surface-variant/60" aria-hidden="true" />
      <p className="text-sm font-bold text-on-surface-variant">
        {isProcessing ? "Reading receipt…" : "Upload a receipt photo"}
      </p>
      <p className="text-xs text-on-surface-variant/80">
        {isProcessing
          ? "This usually takes a few seconds."
          : "We will extract the store, date, and line items for you to review."}
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        capture="environment"
        className="sr-only"
        disabled={disabled || isProcessing}
        onChange={handleFileChange}
      />
      <Button
        type="button"
        variant="outline"
        className="gap-1.5"
        disabled={disabled || isProcessing}
        onClick={() => inputRef.current?.click()}
      >
        {isProcessing ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>{isProcessing ? "Reading receipt…" : "Choose receipt"}</span>
      </Button>
    </div>
  );
}
