import { OCR_MAX_IMAGE_BYTES } from "@/lib/ocr/limits";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validateReceiptImagePayload(
  imageBase64: string,
  mimeType: string,
): { ok: true } | { ok: false; error: string } {
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return { ok: false, error: "invalid_image" };
  }

  const normalized = imageBase64.trim();
  if (!normalized) {
    return { ok: false, error: "invalid_image" };
  }

  const byteLength = estimateBase64ByteLength(normalized);
  if (byteLength > OCR_MAX_IMAGE_BYTES) {
    return { ok: false, error: "invalid_image" };
  }

  return { ok: true };
}

function estimateBase64ByteLength(base64: string): number {
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}
