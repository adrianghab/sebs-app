import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { supabaseUrl, supabaseSecretKey } from "@/lib/supabase/env";

/**
 * Service-role client. Bypasses RLS. Server code only, and only for:
 * customer-link actions, inbound email, Xero, inviting trades, cron-like jobs.
 */
export function createAdminClient() {
  const key = supabaseSecretKey();
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createSupabaseClient<Database>(supabaseUrl!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
