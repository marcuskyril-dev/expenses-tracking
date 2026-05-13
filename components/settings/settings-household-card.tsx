"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";

function canUseClipboard() {
  return typeof navigator !== "undefined" && !!navigator.clipboard?.writeText;
}

export function SettingsHouseholdCard({
  householdId,
  inviteToken,
}: {
  householdId: string;
  inviteToken: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleCopy() {
    setError(null);
    setCopied(false);

    startTransition(async () => {
      try {
        if (!inviteToken) {
          setError("missing_invite_token");
          return;
        }
        if (canUseClipboard()) {
          await navigator.clipboard.writeText(inviteToken);
          setCopied(true);
          return;
        }

        // Fallback for older browsers / restricted contexts.
        const el = document.createElement("textarea");
        el.value = inviteToken;
        el.setAttribute("readonly", "");
        el.style.position = "absolute";
        el.style.left = "-9999px";
        document.body.appendChild(el);
        el.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(el);
        setCopied(ok);
        if (!ok) setError("copy_failed");
      } catch (e) {
        setError(e instanceof Error ? e.message : "copy_failed");
      }
    });
  }

  return (
    <Card className="space-y-4">
      <div>
        <div className="font-label text-sm font-bold text-on-surface">Household</div>
        <div className="mt-1 text-sm text-on-surface-variant">
          Use the invite token to add someone to your household.
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <div className="text-xs font-label font-bold tracking-wide text-on-surface-variant">
            Household ID
          </div>
          <div className="mt-1 font-mono text-xs text-on-surface">{householdId}</div>
        </div>

        <div>
          <div className="text-xs font-label font-bold tracking-wide text-on-surface-variant">
            Invite token
          </div>
          <div className="mt-1 flex items-center gap-2">
            <Input
              value={inviteToken}
              readOnly
              aria-label="Household invite token"
              className="h-9 font-mono text-xs"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={handleCopy}
              disabled={isPending}
              className="shrink-0"
            >
              {isPending ? "Copying…" : copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </div>
      </div>

      {error ? <InlineAlert>{error}</InlineAlert> : null}
    </Card>
  );
}

