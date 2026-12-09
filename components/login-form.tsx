"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Email + password sign-in. "Email me a link" covers first-time setup and
 * forgotten passwords: the link signs them in and takes them to choose a password.
 */
export function LoginForm({ startWithLink = false }: { startWithLink?: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<"password" | "link">(startWithLink ? "link" : "password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function signIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setLoading(false);
      setError(
        error.message.toLowerCase().includes("invalid")
          ? "That email and password don't match. First time here? Tap \"First time or forgot your password\" below."
          : error.message,
      );
      return;
    }
    router.replace("/");
    router.refresh();
  }

  async function sendLink(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/auth/setup`,
    });
    setLoading(false);
    if (error) {
      setError(error.message.toLowerCase().includes("rate") ? "Too many emails just now. Try again in a minute." : error.message);
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <MailCheck className="size-10 text-brand" aria-hidden />
        <h1 className="text-2xl">Check your email</h1>
        <p className="text-[15px] text-charcoal">
          If <span className="font-semibold text-ink">{email}</span> is set up, a link is on its way. Open it on this phone, then choose your
          password.
        </p>
        <p className="text-sm text-charcoal">Not set up yet? Ask Seb to add you.</p>
        <Button variant="ghost" onClick={() => { setSent(false); setMode("password"); }}>
          Back to sign in
        </Button>
      </div>
    );
  }

  const emailField = (
    <div className="grid gap-2">
      <Label htmlFor="email">Email</Label>
      <Input
        id="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@business.com.au"
        required
        className="h-12 text-base"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
    </div>
  );

  if (mode === "link") {
    return (
      <form onSubmit={sendLink} className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl">First time, or forgot your password?</h1>
          <p className="mt-1 text-[15px] text-charcoal">We&apos;ll email you a link. It signs you in and lets you choose a password.</p>
        </div>
        {emailField}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? "Sending…" : "Email me a link"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setMode("password")}>
          I have a password
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={signIn} className="flex flex-col gap-4">
      {emailField}
      <div className="grid gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-12 text-base"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={loading}>
        {loading ? "Signing in…" : "Sign in"}
      </Button>
      <Button type="button" variant="ghost" onClick={() => { setError(null); setMode("link"); }}>
        First time or forgot your password
      </Button>
    </form>
  );
}
