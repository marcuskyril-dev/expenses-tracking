import {
  OCR_IMAGE_INITIAL_JPEG_QUALITY,
  OCR_IMAGE_JPEG_QUALITY_STEP,
  OCR_IMAGE_MIN_JPEG_QUALITY,
  OCR_MAX_IMAGE_BYTES,
  OCR_MAX_IMAGE_HEIGHT_PX,
  OCR_MAX_IMAGE_WIDTH_PX,
} from "@/lib/ocr/limits";

export type CompressedReceiptImage = {
  base64: string;
  mimeType: "image/jpeg";
  previewUrl: string;
};

export async function compressReceiptImage(file: File): Promise<CompressedReceiptImage> {
  const bitmap = await createImageBitmap(file);
  const widthScale = OCR_MAX_IMAGE_WIDTH_PX / bitmap.width;
  const heightScale = OCR_MAX_IMAGE_HEIGHT_PX / bitmap.height;
  const scale = Math.min(1, widthScale, heightScale);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("canvas_unavailable");
  }

  context.filter = "contrast(1.12)";
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let quality = OCR_IMAGE_INITIAL_JPEG_QUALITY;
  let blob = await canvasToJpegBlob(canvas, quality);

  while (blob.size > OCR_MAX_IMAGE_BYTES && quality > OCR_IMAGE_MIN_JPEG_QUALITY) {
    quality = Math.max(
      OCR_IMAGE_MIN_JPEG_QUALITY,
      quality - OCR_IMAGE_JPEG_QUALITY_STEP,
    );
    blob = await canvasToJpegBlob(canvas, quality);
  }

  if (blob.size > OCR_MAX_IMAGE_BYTES) {
    throw new Error("image_too_large");
  }

  const base64 = await blobToBase64(blob);
  const previewUrl = URL.createObjectURL(blob);

  return {
    base64,
    mimeType: "image/jpeg",
    previewUrl,
  };
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("compression_failed"));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality,
    );
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("read_failed"));
        return;
      }

      const commaIndex = result.indexOf(",");
      if (commaIndex === -1) {
        reject(new Error("read_failed"));
        return;
      }

      resolve(result.slice(commaIndex + 1));
    };
    reader.onerror = () => reject(new Error("read_failed"));
    reader.readAsDataURL(blob);
  });
}
