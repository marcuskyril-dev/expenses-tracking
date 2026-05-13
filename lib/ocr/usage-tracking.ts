import type { SupabaseClient } from "@supabase/supabase-js";

import {
  OCR_DAILY_USER_LIMIT,
  OCR_MONTHLY_HOUSEHOLD_LIMIT,
} from "@/lib/ocr/limits";

type UsageSupabase = SupabaseClient;

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function monthStartIsoDate(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
    .toISOString()
    .slice(0, 10);
}

function isMissingUsageTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;

  if (error.code === "42P01" || error.code === "PGRST205") {
    return true;
  }

  const message = error.message?.toLowerCase() ?? "";
  return message.includes("ocr_usage") && message.includes("does not exist");
}

export async function assertWithinOcrLimits(
  supabase: UsageSupabase,
  householdId: string,
  userId: string,
): Promise<
  | { ok: true; trackingEnabled: boolean }
  | { ok: false; error: "limit_reached" }
> {
  const today = todayIsoDate();
  const monthStart = monthStartIsoDate();

  const { data: todayRow, error: todayError } = await supabase
    .from("ocr_usage")
    .select("count")
    .eq("household_id", householdId)
    .eq("user_id", userId)
    .eq("used_at", today)
    .maybeSingle();

  if (todayError) {
    if (isMissingUsageTable(todayError)) {
      return { ok: true, trackingEnabled: false };
    }
    throw new Error(todayError.message);
  }

  if ((todayRow?.count ?? 0) >= OCR_DAILY_USER_LIMIT) {
    return { ok: false, error: "limit_reached" };
  }

  const { data: monthRows, error: monthError } = await supabase
    .from("ocr_usage")
    .select("count")
    .eq("household_id", householdId)
    .gte("used_at", monthStart);

  if (monthError) {
    if (isMissingUsageTable(monthError)) {
      return { ok: true, trackingEnabled: false };
    }
    throw new Error(monthError.message);
  }

  const monthCount = (monthRows ?? []).reduce((sum, row) => sum + row.count, 0);
  if (monthCount >= OCR_MONTHLY_HOUSEHOLD_LIMIT) {
    return { ok: false, error: "limit_reached" };
  }

  return { ok: true, trackingEnabled: true };
}

export async function recordSuccessfulOcrUsage(
  supabase: UsageSupabase,
  householdId: string,
  userId: string,
): Promise<boolean> {
  const today = todayIsoDate();

  const { data: existing, error: readError } = await supabase
    .from("ocr_usage")
    .select("count")
    .eq("household_id", householdId)
    .eq("user_id", userId)
    .eq("used_at", today)
    .maybeSingle();

  if (readError) {
    if (isMissingUsageTable(readError)) {
      return false;
    }
    throw new Error(readError.message);
  }

  if (existing) {
    const { error: updateError } = await supabase
      .from("ocr_usage")
      .update({ count: existing.count + 1 })
      .eq("household_id", householdId)
      .eq("user_id", userId)
      .eq("used_at", today);

    if (updateError) {
      if (isMissingUsageTable(updateError)) {
        return false;
      }
      throw new Error(updateError.message);
    }

    return true;
  }

  const { error: insertError } = await supabase.from("ocr_usage").insert({
    household_id: householdId,
    user_id: userId,
    used_at: today,
    count: 1,
  });

  if (insertError) {
    if (isMissingUsageTable(insertError)) {
      return false;
    }
    throw new Error(insertError.message);
  }

  return true;
}
