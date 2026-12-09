import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { afterLinkSignIn } from "@/lib/auth-links";

/** Invite and reset links (token hash): verify, sign in, then set a password. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  if (tokenHash && type) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      const passwordSet = Boolean(data.user?.user_metadata?.password_set);
      return NextResponse.redirect(`${origin}${afterLinkSignIn(passwordSet, searchParams.get("next"))}`);
    }
  }
  return NextResponse.redirect(`${origin}/auth/error?reason=expired`);
}
