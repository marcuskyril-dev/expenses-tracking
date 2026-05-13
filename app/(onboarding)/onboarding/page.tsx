"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InlineAlert } from "@/components/ui/inline-alert";
import { createHousehold, joinHousehold } from "@/lib/actions/households";

type Mode = "create" | "join";

function errorLabel(error: string) {
  switch (error) {
    case "missing_display_name":
      return "Please enter your name (shown to your household).";
    case "missing_household_name":
      return "Please enter a household name.";
    case "missing_invite_token":
      return "Please enter an invite token.";
    case "token_must_be_6_chars":
      return "Invite token must be 6 characters.";
    case "invalid_token":
      return "That invite token doesn't match any household.";
    case "already_in_household":
      return "You're already in a household. Redirecting…";
    case "not_authenticated":
      return "You're not logged in. Please log in again.";
    default:
      return error;
  }
}

export default function OnboardingPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("create");
  const [isPending, startTransition] = useTransition();

  const [displayName, setDisplayName] = useState("");
  const [householdName, setHouseholdName] = useState("");
  const [token, setToken] = useState("");

  const [error, setError] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    if (!displayName.trim()) return false;
    if (mode === "create") return !!householdName.trim();
    return token.trim().length === 6;
  }, [displayName, householdName, mode, token]);

  function handleSubmit() {
    setError(null);

    if (mode === "join" && token.trim().length !== 6) {
      setError("token_must_be_6_chars");
      return;
    }

    startTransition(async () => {
      const result =
        mode === "create"
          ? await createHousehold({
              householdName,
              displayName,
            })
          : await joinHousehold({
              inviteToken: token,
              displayName,
            });

      if (result.error) {
        setError(result.error);
        if (result.error === "already_in_household") {
          router.replace("/");
        }
        return;
      }

      router.replace("/");
    });
  }

  return (
    <main className="mx-auto flex w-full max-w-content flex-1 flex-col justify-center px-gutter py-6">
      <h1 className="font-heading text-2xl font-bold tracking-tight text-on-surface">
        Create or join your household
      </h1>
      <p className="mt-2 font-body text-sm text-on-surface-variant">
        SnackMoney needs a household before you can start tracking expenses.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-2 rounded-lg bg-surface-container p-1">
        <button
          type="button"
          onClick={() => setMode("create")}
          className={[
            "h-10 rounded-md font-label text-sm font-bold transition-colors",
            mode === "create"
              ? "bg-surface-container-lowest text-on-surface shadow-sm"
              : "text-on-surface-variant hover:text-on-surface",
          ].join(" ")}
          aria-pressed={mode === "create"}
        >
          Create
        </button>
        <button
          type="button"
          onClick={() => setMode("join")}
          className={[
            "h-10 rounded-md font-label text-sm font-bold transition-colors",
            mode === "join"
              ? "bg-surface-container-lowest text-on-surface shadow-sm"
              : "text-on-surface-variant hover:text-on-surface",
          ].join(" ")}
          aria-pressed={mode === "join"}
        >
          Join
        </button>
      </div>

      <div className="mt-6 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="displayName">Your name</Label>
          <Input
            id="displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Marcus"
            autoComplete="name"
          />
        </div>

        {mode === "create" ? (
          <div className="space-y-2">
            <Label htmlFor="householdName">Household name</Label>
            <Input
              id="householdName"
              value={householdName}
              onChange={(e) => setHouseholdName(e.target.value)}
              placeholder="e.g. Lim Household"
              autoComplete="organization"
            />
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="token">Invite token</Label>
            <Input
              id="token"
              value={token}
              onChange={(e) =>
                setToken(e.target.value.toUpperCase().replace(/\s+/g, ""))
              }
              placeholder="ABC123"
              inputMode="text"
              autoComplete="off"
              maxLength={6}
            />
            <p className="font-body text-xs text-on-surface-variant">
              6 characters, uppercase letters and numbers.
            </p>
          </div>
        )}

        {error ? <InlineAlert>{errorLabel(error)}</InlineAlert> : null}

        <Button
          type="button"
          onClick={handleSubmit}
          disabled={!canSubmit || isPending}
        >
          {isPending
            ? "Working…"
            : mode === "create"
              ? "Create household"
              : "Join household"}
        </Button>
      </div>
    </main>
  );
}
