// Supabase connection settings.
// Accepts our own names and the names the Supabase <> Vercel integration syncs
// (it may use the older anon / service_role names). Placeholders are skipped.
// NEXT_PUBLIC_ values must be referenced literally so Next.js inlines them.

function pick(...values: (string | undefined)[]): string | undefined {
  return values.find((v) => v && !/placeholder|replace|change-me|changeme/i.test(v));
}

export const supabaseUrl = pick(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_URL);

export const supabasePublishableKey = pick(
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

/** Server only. */
export function supabaseSecretKey(): string | undefined {
  return pick(process.env.SUPABASE_SECRET_KEY, process.env.SUPABASE_SERVICE_ROLE_KEY);
}
