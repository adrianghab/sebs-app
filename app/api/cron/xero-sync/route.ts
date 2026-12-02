import { NextResponse, type NextRequest } from "next/server";
import { syncXeroPayments, xeroConfigured } from "@/lib/xero";
import { notifyReviewRequest } from "@/lib/notify";

/** Hourly safety net in case a Xero webhook is missed (Vercel Cron, see vercel.json). */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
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
