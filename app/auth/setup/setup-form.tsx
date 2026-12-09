"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const MIN_PASSWORD = 8;

export function SetupForm({ email }: { email: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD) return setError(`Use at least ${MIN_PASSWORD} characters.`);
    if (password !== confirm) return setError("The two passwords don't match.");
    setSaving(true);
    const { error } = await createClient().auth.updateUser({ password, data: { password_set: true } });
    if (error) {
      setSaving(false);
      setError(
        error.message.toLowerCase().includes("different from the old")
          ? "That's your current password. Choose a new one, or go back to sign in."
          : error.message,
      );
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {/* Lets password managers save the login against the right email. */}
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      <div className="grid gap-2">
        <Label htmlFor="new-password">New password</Label>
        <Input
          id="new-password"
          type="password"
          autoComplete="new-password"
          required
          className="h-12 text-base"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p className="text-sm text-charcoal">At least {MIN_PASSWORD} characters.</p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="confirm-password">Type it again</Label>
        <Input
          id="confirm-password"
          type="password"
          autoComplete="new-password"
          required
          className="h-12 text-base"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={saving}>
        {saving ? "Saving…" : "Save password and continue"}
      </Button>
    </form>
  );
}
