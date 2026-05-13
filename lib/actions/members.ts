"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";

type ActionResult<T> = { data: T | null; error: string | null };

export async function updateDisplayName(input: {
  displayName: string;
}): Promise<ActionResult<{ displayName: string }>> {
  try {
    const displayName = input.displayName.trim();
    if (!displayName) return { data: null, error: "missing_display_name" };

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) return { data: null, error: "not_authenticated" };

    const { data, error } = await supabase
      .from("household_members")
      .update({ display_name: displayName })
      .eq("user_id", user.id)
      .select("display_name")
      .maybeSingle();

    if (error) return { data: null, error: error.message };
    if (!data) return { data: null, error: "member_update_failed" };
    const updated = data as { display_name?: unknown } | null;
    const updatedName = typeof updated?.display_name === "string" ? updated.display_name.trim() : "";
    if (!updatedName) return { data: null, error: "member_update_failed" };

    return { data: { displayName: updatedName }, error: null };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    return { data: null, error: message };
  }
}

