/**
 * The app's public address, for links in emails and redirects.
 * On Vercel this is the project's production domain (custom domain once added),
 * so it's always right without configuring anything. NEXT_PUBLIC_SITE_URL is
 * the fallback for local dev and other hosts.
 */
export function siteUrl(): string {
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
}
