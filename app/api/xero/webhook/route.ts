import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { after } from "next/server";
import { syncXeroPayments } from "@/lib/xero";
import { notifyReviewRequest } from "@/lib/notify";

/**
 * Xero webhook (Invoices). Xero signs each request with the webhook key;
 * a bad signature must get 401 and a good one 200 (that is also how Xero's
 * "intent to receive" check works). Work happens after the response.
 */
export async function POST(request: NextRequest) {
  const key = process.env.XERO_WEBHOOK_KEY;
  if (!key) return new NextResponse(null, { status: 401 });
  const body = await request.text();
  const expected = Buffer.from(createHmac("sha256", key).update(body).digest("base64"));
  const given = Buffer.from(request.headers.get("x-xero-signature") ?? "");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return new NextResponse(null, { status: 401 });

  let ids: string[] = [];
  try {
    const payload = JSON.parse(body) as { events?: { eventCategory?: string; resourceId?: string }[] };
    ids = (payload.events ?? []).filter((e) => e.eventCategory === "INVOICE" && e.resourceId).map((e) => e.resourceId!);
  } catch {
    // Intent-to-receive pings can be empty; still 200.
  }
  if (ids.length) {
    after(async () => {
      try {
        const { paid } = await syncXeroPayments(ids);
        await Promise.all(paid.map((jobId) => notifyReviewRequest(jobId)));
      } catch (e) {
        console.error("[xero webhook] sync failed", e);
      }
    });
  }
  return new NextResponse(null, { status: 200 });
}
