import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/site";

/**
 * A one-time link that signs the person in and takes them to choose a password.
 * Used in invite emails. Built from the token hash so it works server-side
 * (/auth/confirm) without depending on the browser that requested it.
 * Expires with Supabase's email link expiry (set to 24 hours on the live project); after that
 * they use "Email me a link" on the sign-in page.
 */
export async function setupLink(email: string): Promise<string> {
  const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "recovery", email });
  const hash = data?.properties?.hashed_token;
  if (error || !hash) return `${siteUrl()}/auth/login?setup=1`;
  return `${siteUrl()}/auth/confirm?token_hash=${encodeURIComponent(hash)}&type=recovery&next=/auth/setup`;
}

/** Where to send someone right after a link sign-in. */
export function afterLinkSignIn(passwordSet: boolean, next: string | null): string {
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  if (safe) return safe;
  return passwordSet ? "/" : "/auth/setup";
}
