/**
 * The app's public address, for links in emails and redirects.
 * APP_URL wins when set (e.g. https://elementsdefence.vercel.app), because a
 * project can have several production domains and Vercel's own pick
 * (VERCEL_PROJECT_PRODUCTION_URL) is simply the shortest. NEXT_PUBLIC_SITE_URL
 * is the fallback for local dev and other hosts.
 */
export function siteUrl(): string {
  const own = process.env.APP_URL?.trim().replace(/\/$/, "");
  if (own && /^https?:\/\//.test(own)) return own;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
}
