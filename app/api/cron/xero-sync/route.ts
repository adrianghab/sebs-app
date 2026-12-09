import { NextResponse, type NextRequest } from "next/server";
import { syncXeroPayments, xeroConfigured } from "@/lib/xero";
import { notifyReviewRequest } from "@/lib/notify";
import { isUnset } from "@/lib/secrets";

/**
 * Safety net in case a Xero webhook is missed (Vercel Cron, see vercel.json).
 * With CRON_SECRET set, Vercel's bearer token is required. Without it, only
 * Vercel's cron user agent is accepted: the job just re-checks Xero for payments,
 * so a spoofed call can't change anything Xero doesn't already say.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorised = isUnset(secret)
    ? (request.headers.get("user-agent") ?? "").startsWith("vercel-cron")
    : request.headers.get("authorization") === `Bearer ${secret}`;
  if (!authorised) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  if (!xeroConfigured() || process.env.INVOICE_PROVIDER !== "xero") return NextResponse.json({ skipped: "Xero not in use" });
  try {
    const result = await syncXeroPayments();
    await Promise.all(result.paid.map((jobId) => notifyReviewRequest(jobId)));
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
