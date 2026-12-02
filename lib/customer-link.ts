import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed, expiring, single-purpose links for customers (no login).
 * Token = base64url(jobId.purpose.expiry).base64url(hmac)
 */
export type LinkPurpose = "times" | "review";
const DAY = 24 * 60 * 60 * 1000;

function secret(): string {
  const s = process.env.CUSTOMER_LINK_SECRET;
  if (!s || s.length < 32) throw new Error("CUSTOMER_LINK_SECRET must be set (32+ characters)");
  return s;
}

const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");
const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function createCustomerToken(jobId: string, purpose: LinkPurpose = "times", days = 14): string {
  const payload = `${jobId}.${purpose}.${Date.now() + days * DAY}`;
  return `${b64(payload)}.${sign(payload)}`;
}

export function verifyCustomerToken(token: string, purpose: LinkPurpose = "times"): { jobId: string } | null {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  let payload: string;
  try {
    payload = Buffer.from(encoded, "base64url").toString("utf8");
  } catch {
    return null;
  }
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const [jobId, p, expiry] = payload.split(".");
  if (p !== purpose || !jobId || Number(expiry) < Date.now()) return null;
  return { jobId };
}

export function customerLinkUrl(jobId: string): string {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return `${base}/c/${createCustomerToken(jobId)}`;
}

export function reviewLinkUrl(jobId: string): string {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return `${base}/r/${createCustomerToken(jobId, "review", 60)}`;
}
