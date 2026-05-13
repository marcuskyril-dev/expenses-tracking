"use server";

import { cookies } from "next/headers";

import { createServerSupabaseClient } from "@/lib/supabase/server";

type ActionResult<T> = { data: T | null; error: string | null };

export async function createHousehold(input: {
  householdName: string;
  displayName: string;
}): Promise<ActionResult<{ householdId: string }>> {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) return { data: null, error: "not_authenticated" };

  const householdName = input.householdName.trim();
  const displayName = input.displayName.trim();

  if (!householdName) return { data: null, error: "missing_household_name" };
  if (!displayName) return { data: null, error: "missing_display_name" };

  const { data, error } = await supabase.rpc("create_household_with_owner", {
    p_household_name: householdName,
    p_display_name: displayName,
  });

  if (error) {
    const message = (error.message ?? "").toLowerCase();
    if (message.includes("already_in_household")) {
      return { data: null, error: "already_in_household" };
    }
    if (message.includes("missing_household_name")) {
      return { data: null, error: "missing_household_name" };
    }
    if (message.includes("missing_display_name")) {
      return { data: null, error: "missing_display_name" };
    }
    if (message.includes("not_authenticated")) {
      return { data: null, error: "not_authenticated" };
    }
    return { data: null, error: error.message ?? "create_household_failed" };
  }

  const householdId = String(data);

  const cookieStore = await cookies();
  cookieStore.set("household_id", householdId, { path: "/" });

  return { data: { householdId }, error: null };
}

export async function joinHousehold(input: {
  inviteToken: string;
  displayName: string;
}): Promise<ActionResult<{ householdId: string }>> {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) return { data: null, error: "not_authenticated" };

  const inviteToken = input.inviteToken.trim();
  const displayName = input.displayName.trim();

  if (!inviteToken) return { data: null, error: "missing_invite_token" };
  if (!displayName) return { data: null, error: "missing_display_name" };

  const { data, error } = await supabase.rpc("join_household_by_token", {
    p_token: inviteToken,
    p_display_name: displayName,
  });

  if (error) {
    const message = (error.message ?? "").toLowerCase();
    if (message.includes("invalid_token")) {
      return { data: null, error: "invalid_token" };
    }
    if (message.includes("already_in_household")) {
      return { data: null, error: "already_in_household" };
    }
    return { data: null, error: "join_failed" };
  }

  const householdId = String(data);
  const cookieStore = await cookies();
  cookieStore.set("household_id", householdId, { path: "/" });

  return { data: { householdId }, error: null };
}
