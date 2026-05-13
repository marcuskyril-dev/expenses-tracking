import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCategories } from "@/lib/supabase/categories";
import { getHouseholdMembers } from "@/lib/supabase/settings";

import { AppHeaderClient } from "@/components/app/app-header-client";

function initialsFromName(fullName: string) {
  const parts = fullName.trim().split(/\s+/g).filter(Boolean);
  const first = parts[0]?.[0]?.toUpperCase() ?? "?";
  const second = parts.length > 1 ? (parts[1]?.[0]?.toUpperCase() ?? "") : "";
  return first + second;
}

export async function AppHeader() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const email = user?.email ?? null;

  let displayName: string | null = null;
  let defaultPaidByMemberId = "";
  let expenseDialogMembers: Array<{ id: string; display_name: string }> = [];

  if (user?.id) {
    const { data } = await supabase
      .from("household_members")
      .select("id, household_id, display_name")
      .eq("user_id", user.id)
      .maybeSingle();

    const row = data as { id?: string; household_id?: string; display_name?: string } | null;
    displayName =
      typeof row?.display_name === "string" ? row.display_name.trim() || null : null;

    if (row?.id && row?.household_id) {
      defaultPaidByMemberId = row.id;
      const { data: memberList } = await getHouseholdMembers({
        householdId: row.household_id,
      });
      expenseDialogMembers = memberList.map((m) => ({
        id: m.id,
        display_name: m.display_name,
      }));
    }
  }

  const initials = displayName
    ? initialsFromName(displayName)
    : email
      ? (email.split("@")[0]?.[0]?.toUpperCase() ?? "?")
      : "?";

  const categories = await getCategories();

  return (
    <AppHeaderClient
      initials={initials}
      label={displayName ?? email ?? ""}
      categories={categories}
      members={expenseDialogMembers}
      defaultPaidByMemberId={defaultPaidByMemberId}
    />
  );
}

