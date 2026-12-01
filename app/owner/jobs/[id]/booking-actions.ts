"use server";

import { createElement } from "react";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { customerLinkUrl } from "@/lib/customer-link";
import { sendEmail } from "@/lib/email";
import { firstName } from "@/lib/format";
import { fail, type ActionResult } from "@/lib/actions";
import { BookingLinkEmail } from "@/emails/templates";

export async function emailBookingLink(jobId: string): Promise<ActionResult> {
  await requireOwner();
  const supabase = await createClient();
  const { data: job, error } = await supabase
    .from("jobs")
    .select("id, status, address, customer:customers ( name, email ), trade:trades!jobs_assigned_trade_id_fkey ( business_name )")
    .eq("id", jobId)
    .single();
  if (error) return fail(error);
  if (job.status !== "accepted") return { ok: false, error: "This job isn't waiting for times" };
  if (!job.customer?.email) return { ok: false, error: "Add the customer's email first, or copy the link and text it" };

  const res = await sendEmail({
    to: job.customer.email,
    subject: "Pick a time for your job",
    react: createElement(BookingLinkEmail, {
      name: firstName(job.customer.name),
      trade: job.trade?.business_name ?? "Your tradie",
      address: job.address,
      url: customerLinkUrl(job.id),
    }),
  });
  return res.ok ? { ok: true } : { ok: false, error: res.error };
}
