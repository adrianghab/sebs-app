import "server-only";
import { createHmac } from "node:crypto";
import { supabaseSecretKey } from "@/lib/supabase/env";

/** True when a value is missing or still a deploy placeholder. */
export function isUnset(v: string | undefined | null): v is undefined | null {
  return !v || /placeholder|replace|change-me|changeme|^xxx|^todo$/i.test(v);
}

/**
 * Key for signing customer booking and rating links.
 * Uses CUSTOMER_LINK_SECRET when it is set properly; otherwise derives a stable
 * key from the Supabase secret key, so nobody has to paste a second secret.
 * Changing either value invalidates links already sent.
 */
export function customerLinkSecret(): string {
  const own = process.env.CUSTOMER_LINK_SECRET;
  if (!isUnset(own) && own.length >= 32) return own;
  const base = supabaseSecretKey();
  if (!base) throw new Error("Set CUSTOMER_LINK_SECRET or the Supabase secret key");
  return createHmac("sha256", base).update("elements-defence:customer-link:v1").digest("hex");
}
