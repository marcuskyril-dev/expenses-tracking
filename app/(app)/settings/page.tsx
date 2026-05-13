import { PageHeader } from "@/components/ui/page-header";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { SettingsProfileCard } from "@/components/settings/settings-profile-card";
import { SettingsHouseholdCard } from "@/components/settings/settings-household-card";
import { SettingsMembersCard } from "@/components/settings/settings-members-card";
import { getCurrentHouseholdMember, getHousehold, getHouseholdMembers } from "@/lib/supabase/settings";

export default async function SettingsPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const householdId = (await cookies()).get("household_id")?.value ?? null;

  const userId = user?.id ?? null;

  const member = userId ? await getCurrentHouseholdMember({ userId }) : { data: null, error: "not_authenticated" };
  const effectiveHouseholdId = member.data?.household_id ?? householdId;

  const household =
    effectiveHouseholdId ? await getHousehold({ householdId: effectiveHouseholdId }) : { data: null, error: "missing_household_context" };

  const members =
    effectiveHouseholdId ? await getHouseholdMembers({ householdId: effectiveHouseholdId }) : { data: [], error: "missing_household_context" };

  return (
    <main className="flex flex-1 flex-col gap-6">
      <PageHeader title="Settings" description="Manage your household profile and sharing." />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <SettingsProfileCard initialDisplayName={member.data?.display_name ?? ""} />
          {effectiveHouseholdId && household.data?.invite_token ? (
            <SettingsHouseholdCard
              householdId={effectiveHouseholdId}
              inviteToken={household.data.invite_token}
            />
          ) : (
            <SettingsHouseholdCard householdId={effectiveHouseholdId ?? ""} inviteToken="" />
          )}
        </div>

        <div className="lg:col-span-7">
          <SettingsMembersCard members={members.data} />
        </div>
      </div>
    </main>
  );
}
