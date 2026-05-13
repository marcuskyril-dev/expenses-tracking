import { createServerSupabaseClient } from "@/lib/supabase/server";

export type HouseholdMemberRow = {
  id: string;
  household_id: string;
  user_id: string;
  display_name: string;
  role: string;
  joined_at: string;
};

export type HouseholdRow = {
  id: string;
  invite_token: string;
  name: string;
  gst_rate: string;
};

export async function getCurrentHouseholdMember(input: {
  userId: string;
}): Promise<{ data: Pick<HouseholdMemberRow, "id" | "household_id" | "display_name" | "role"> | null; error: string | null }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("household_members")
      .select("id, household_id, display_name, role")
      .eq("user_id", input.userId)
      .maybeSingle();

    if (error) return { data: null, error: error.message };
    if (!data) return { data: null, error: null };

    const row = data as Partial<HouseholdMemberRow>;
    if (
      typeof row.id !== "string" ||
      typeof row.household_id !== "string" ||
      typeof row.display_name !== "string" ||
      typeof row.role !== "string"
    ) {
      return { data: null, error: "invalid_member_row" };
    }

    return {
      data: {
        id: row.id,
        household_id: row.household_id,
        display_name: row.display_name,
        role: row.role,
      },
      error: null,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    return { data: null, error: message };
  }
}

export async function getHousehold(input: {
  householdId: string;
}): Promise<{ data: Pick<HouseholdRow, "id" | "invite_token"> | null; error: string | null }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("households")
      .select("id, invite_token")
      .eq("id", input.householdId)
      .maybeSingle();

    if (error) return { data: null, error: error.message };
    if (!data) return { data: null, error: null };

    const row = data as Partial<HouseholdRow>;
    if (typeof row.id !== "string" || typeof row.invite_token !== "string") {
      return { data: null, error: "invalid_household_row" };
    }

    return { data: { id: row.id, invite_token: row.invite_token }, error: null };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    return { data: null, error: message };
  }
}

export async function getHouseholdMembers(input: {
  householdId: string;
}): Promise<{ data: Array<Pick<HouseholdMemberRow, "id" | "display_name" | "role" | "joined_at">>; error: string | null }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("household_members")
      .select("id, display_name, role, joined_at")
      .eq("household_id", input.householdId)
      .order("role", { ascending: true })
      .order("joined_at", { ascending: true });

    if (error) return { data: [], error: error.message };

    const rows = (data as Array<Record<string, unknown>> | null) ?? [];
    const mapped = rows
      .map((r) => {
        const id = typeof r.id === "string" ? r.id : null;
        const display_name = typeof r.display_name === "string" ? r.display_name : null;
        const role = typeof r.role === "string" ? r.role : null;
        const joined_at = typeof r.joined_at === "string" ? r.joined_at : null;
        if (!id || !display_name || !role || !joined_at) return null;
        return { id, display_name, role, joined_at };
      })
      .filter((x): x is { id: string; display_name: string; role: string; joined_at: string } => x !== null);

    return { data: mapped, error: null };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    return { data: [], error: message };
  }
}

