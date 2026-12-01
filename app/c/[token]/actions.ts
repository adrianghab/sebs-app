"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyCustomerToken } from "@/lib/customer-link";
import { fail, type ActionResult } from "@/lib/actions";
import { notifyBooked, notifyTimesReady } from "@/lib/notify";

export async function submitCustomerTimes(
  token: string,
  windows: { starts_at: string; ends_at: string }[],
): Promise<ActionResult> {
  const link = verifyCustomerToken(token);
  if (!link) return { ok: false, error: "This link has expired. Ask Seb for a new one." };
  const admin = createAdminClient();
  const { error } = await admin.rpc("customer_offer_times", { p_job_id: link.jobId, p_windows: windows });
  if (error) return fail(error);
  after(() => notifyTimesReady(link.jobId));
  revalidatePath(`/c/${token}`);
  return { ok: true };
}

export async function customerPickTime(token: string, optionId: string): Promise<ActionResult> {
  const link = verifyCustomerToken(token);
  if (!link) return { ok: false, error: "This link has expired. Ask Seb for a new one." };
  const admin = createAdminClient();
  // Make sure the option belongs to this job before calling the function.
  const { data: option } = await admin.from("time_options").select("job_id").eq("id", optionId).maybeSingle();
  if (option?.job_id !== link.jobId) return { ok: false, error: "That time isn't available" };
  const { error } = await admin.rpc("customer_pick_time", { p_option_id: optionId });
  if (error) return fail(error);
  after(() => notifyBooked(link.jobId));
  revalidatePath(`/c/${token}`);
  return { ok: true };
}
