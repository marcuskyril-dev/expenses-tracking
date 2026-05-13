"use client";

import { useMemo, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InlineAlert } from "@/components/ui/inline-alert";
import { updateDisplayName } from "@/lib/actions/members";

export function SettingsProfileCard({ initialDisplayName }: { initialDisplayName: string }) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [baseline, setBaseline] = useState(initialDisplayName);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  const canSave = useMemo(() => {
    const next = displayName.trim();
    return next.length > 0 && next !== baseline.trim() && !isPending;
  }, [baseline, displayName, isPending]);

  function handleSave() {
    setError(null);
    setSaved(false);

    startTransition(async () => {
      const result = await updateDisplayName({ displayName });
      if (result.error) {
        setError(result.error);
        return;
      }
      const next = result.data?.displayName ?? displayName.trim();
      setBaseline(next);
      setDisplayName(next);
      setSaved(true);
    });
  }

  return (
    <Card className="space-y-4">
      <div>
        <div className="font-label text-sm font-bold text-on-surface">Profile</div>
        <div className="mt-1 text-sm text-on-surface-variant">
          This name is shown to your household.
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="displayName">Display name</Label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Input
            id="displayName"
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
              setSaved(false);
            }}
            autoComplete="name"
            placeholder="e.g. Martin Lee"
          />
          <Button
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            className="sm:shrink-0"
          >
            {isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      {error ? <InlineAlert>{error}</InlineAlert> : null}
      {saved && !error ? (
        <div className="text-sm text-on-surface-variant">Saved.</div>
      ) : null}

    </Card>
  );
}

