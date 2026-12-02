import { siteUrl } from "@/lib/site";
import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { newXeroClient, xeroConfigured } from "@/lib/xero";

/** Owner starts the Xero connection. */
export async function GET() {
  const session = await getSession();
  if (session?.profile.role !== "owner") return NextResponse.redirect(new URL("/", siteUrl()));
  if (!xeroConfigured()) return NextResponse.json({ error: "Set XERO_CLIENT_ID and XERO_CLIENT_SECRET first" }, { status: 503 });
  const state = randomBytes(16).toString("hex");
  (await cookies()).set("xero_state", state, { httpOnly: true, sameSite: "lax", secure: true, maxAge: 600, path: "/" });
  const xero = newXeroClient(state);
  await xero.initialize();
  return NextResponse.redirect(await xero.buildConsentUrl());
}
