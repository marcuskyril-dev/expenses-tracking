import { z } from "zod/v4";

import {
  OCR_OPENAI_IMAGE_DETAIL,
  OCR_OPENAI_MAX_OUTPUT_TOKENS,
  OCR_OPENAI_MODEL,
} from "@/lib/ocr/openai-config";
import {
  buildOcrReceiptResult,
  modelResponseSchema,
} from "@/lib/ocr/parse-receipt-response";
import {
  RECEIPT_OCR_JSON_SCHEMA,
  RECEIPT_OCR_SYSTEM_PROMPT,
  RECEIPT_OCR_USER_PROMPT,
} from "@/lib/ocr/prompt";
import type { OcrReceiptResult } from "@/lib/ocr/types";
import {
  assertWithinOcrLimits,
  recordSuccessfulOcrUsage,
} from "@/lib/ocr/usage-tracking";
import { validateReceiptImagePayload } from "@/lib/ocr/validate-receipt-image";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  imageBase64: z.string().min(1),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

function jsonError(error: string, status: number) {
  return Response.json({ error }, { status });
}

function extractCompletionContent(completionJson: unknown): {
  content: string | null;
  truncated: boolean;
} {
  if (
    typeof completionJson !== "object" ||
    completionJson === null ||
    !("choices" in completionJson) ||
    !Array.isArray(completionJson.choices) ||
    !completionJson.choices[0] ||
    typeof completionJson.choices[0] !== "object" ||
    completionJson.choices[0] === null
  ) {
    return { content: null, truncated: false };
  }

  const choice = completionJson.choices[0];
  const truncated =
    "finish_reason" in choice && choice.finish_reason === "length";

  if (
    !("message" in choice) ||
    typeof choice.message !== "object" ||
    choice.message === null ||
    !("content" in choice.message) ||
    typeof choice.message.content !== "string"
  ) {
    return { content: null, truncated };
  }

  return { content: choice.message.content, truncated };
}

async function parseReceiptImage(
  imageUrl: string,
): Promise<{ result: OcrReceiptResult } | { error: "ocr_failed" | "ocr_empty" }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return { error: "ocr_failed" };
  }

  let completionResponse: Response;
  try {
    completionResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: OCR_OPENAI_MODEL,
        temperature: 0,
        max_tokens: OCR_OPENAI_MAX_OUTPUT_TOKENS,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "receipt_parse",
            strict: true,
            schema: RECEIPT_OCR_JSON_SCHEMA,
          },
        },
        messages: [
          { role: "system", content: RECEIPT_OCR_SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: RECEIPT_OCR_USER_PROMPT,
              },
              {
                type: "image_url",
                image_url: {
                  url: imageUrl,
                  detail: OCR_OPENAI_IMAGE_DETAIL,
                },
              },
            ],
          },
        ],
      }),
    });
  } catch {
    return { error: "ocr_failed" };
  }

  if (!completionResponse.ok) {
    return { error: "ocr_failed" };
  }

  const completionJson: unknown = await completionResponse.json();
  const { content, truncated } = extractCompletionContent(completionJson);
  if (!content) {
    return { error: "ocr_failed" };
  }

  let parsedContent: unknown;
  try {
    parsedContent = JSON.parse(content);
  } catch {
    return { error: "ocr_failed" };
  }

  const parsedModel = modelResponseSchema.safeParse(parsedContent);
  if (!parsedModel.success) {
    return { error: "ocr_failed" };
  }

  const result = buildOcrReceiptResult(parsedModel.data, { truncated });
  if (result.items.length === 0) {
    return { error: "ocr_empty" };
  }

  return { result };
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return jsonError("not_authenticated", 401);
  }

  const { data: member, error: memberError } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", user.id)
    .single();

  if (memberError || !member) {
    return jsonError("no_household", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("invalid_image", 400);
  }

  const parsedBody = requestSchema.safeParse(body);
  if (!parsedBody.success) {
    return jsonError("invalid_image", 400);
  }

  const imageCheck = validateReceiptImagePayload(
    parsedBody.data.imageBase64,
    parsedBody.data.mimeType,
  );
  if (!imageCheck.ok) {
    return jsonError(imageCheck.error, 400);
  }

  let limitCheck: Awaited<ReturnType<typeof assertWithinOcrLimits>>;
  try {
    limitCheck = await assertWithinOcrLimits(
      supabase,
      member.household_id,
      user.id,
    );
  } catch {
    return jsonError("usage_unavailable", 500);
  }

  if (!limitCheck.ok) {
    return jsonError("limit_reached", 429);
  }

  const imageUrl = `data:${parsedBody.data.mimeType};base64,${parsedBody.data.imageBase64}`;
  const parsedReceipt = await parseReceiptImage(imageUrl);
  if ("error" in parsedReceipt) {
    return jsonError(parsedReceipt.error, parsedReceipt.error === "ocr_empty" ? 422 : 502);
  }

  try {
    const recorded = await recordSuccessfulOcrUsage(
      supabase,
      member.household_id,
      user.id,
    );
    if (!recorded && limitCheck.trackingEnabled) {
      parsedReceipt.result.warnings.push("Scan usage was not recorded for this receipt.");
    }
  } catch {
    parsedReceipt.result.warnings.push("Scan usage was not recorded for this receipt.");
  }

  return Response.json(parsedReceipt.result);
}
