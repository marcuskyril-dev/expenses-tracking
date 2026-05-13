"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InlineAlert } from "@/components/ui/inline-alert";
import { signupWithEmailPassword } from "@/lib/actions/auth";

export default function SignupPage() {
  const [isPending, startTransition] = useTransition();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await signupWithEmailPassword({ email, password });

      if (result.error) {
        setError(result.error);
        return;
      }

      if (result.data?.needsEmailConfirmation) {
        setConfirmationSent(true);
      }
    });
  }

  if (confirmationSent) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-gutter py-6">
        <h1 className="font-heading text-2xl font-bold tracking-tight text-on-surface">
          Check your email
        </h1>
        <p className="mt-2 font-body text-sm text-on-surface-variant">
          We sent a confirmation link to <strong>{email}</strong>. Click the
          link to activate your account, then come back to log in.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block font-label text-sm font-bold text-on-surface hover:underline"
        >
          Back to login
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-gutter py-6">
      <h1 className="font-heading text-2xl font-bold tracking-tight text-on-surface">
        Sign up
      </h1>
      <p className="mt-2 font-body text-sm text-on-surface-variant">
        Create an account to start tracking household expenses.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="new-password"
            minLength={6}
            required
          />
          <p className="font-body text-xs text-on-surface-variant">
            At least 6 characters.
          </p>
        </div>

        {error && <InlineAlert>{error}</InlineAlert>}

        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-center font-body text-sm text-on-surface-variant">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-on-surface hover:underline"
        >
          Log in
        </Link>
      </p>
    </main>
  );
}
