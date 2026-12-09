import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { afterLinkSignIn } from "@/lib/auth-links";

/** Emailed-link landing (PKCE code): swap it for a session, then set a password if they haven't. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const passwordSet = Boolean(data.user?.user_metadata?.password_set);
      return NextResponse.redirect(`${origin}${afterLinkSignIn(passwordSet, searchParams.get("next"))}`);
    }
  }
  return NextResponse.redirect(`${origin}/auth/error?reason=expired`);
}
