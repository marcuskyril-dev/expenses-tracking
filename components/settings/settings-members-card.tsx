import { Card } from "@/components/ui/card";

export type SettingsMember = {
  id: string;
  display_name: string;
  role: string;
  joined_at: string;
};

function roleLabel(role: string) {
  if (role === "owner") return "Owner";
  return "Member";
}

export function SettingsMembersCard({ members }: { members: SettingsMember[] }) {
  return (
    <Card className="space-y-4">
      <div>
        <div className="font-label text-sm font-bold text-on-surface">Members</div>
        <div className="mt-1 text-sm text-on-surface-variant">
          Everyone currently in your household.
        </div>
      </div>

      <div className="divide-y divide-outline-variant overflow-hidden rounded-lg border border-outline-variant">
        {members.map((m) => (
          <div
            key={m.id}
            className="flex items-start justify-between gap-4 bg-surface-container-lowest px-4 py-3"
          >
            <div className="min-w-0">
              <div className="truncate font-label text-sm font-bold text-on-surface">
                {m.display_name}
              </div>
              <div className="mt-1 text-xs text-on-surface-variant">
                {roleLabel(m.role)}
              </div>
            </div>
            <div className="shrink-0 font-mono text-[11px] text-on-surface-variant">
              Joined on {m.joined_at.slice(0, 10)}
            </div>
          </div>
        ))}
        {members.length === 0 ? (
          <div className="bg-surface-container-lowest px-4 py-3 text-sm text-on-surface-variant">
            No members found.
          </div>
        ) : null}
      </div>
    </Card>
  );
}

