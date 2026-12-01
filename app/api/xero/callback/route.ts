import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { newXeroClient, saveXeroConnection } from "@/lib/xero";

export async function GET(request: NextRequest) {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? request.nextUrl.origin;
  const session = await getSession();
  if (session?.profile.role !== "owner") return NextResponse.redirect(new URL("/", site));

  const jar = await cookies();
  const expected = jar.get("xero_state")?.value;
  jar.delete("xero_state");
  if (!expected || request.nextUrl.searchParams.get("state") !== expected) {
    return NextResponse.redirect(new URL("/owner/money?xero=error", site));
  }
  try {
    const xero = newXeroClient(expected);
    await xero.initialize();
    await xero.apiCallback(request.url);
    await saveXeroConnection(xero);
    return NextResponse.redirect(new URL("/owner/money?xero=connected", site));
  } catch (e) {
    console.error("[xero] callback failed", e);
    return NextResponse.redirect(new URL("/owner/money?xero=error", site));
  }
}
