"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/actions";
import { parseMoney } from "@/lib/format";
import { after } from "next/server";
import { notifyJobClosed, notifyNewOffer, notifyReviewRequest, notifyWon } from "@/lib/notify";

const jobPath = (id: string) => `/owner/jobs/${id}`;

function refresh(id?: string) {
  revalidatePath("/owner");
  if (id) revalidatePath(jobPath(id));
}

// ---------------------------------------------------------------------------
// Create / edit
// ---------------------------------------------------------------------------
const newJobSchema = z.object({
  customerId: z.string().guid().optional().or(z.literal("")),
  customerName: z.string().trim().optional(),
  customerEmail: z.string().trim().email("Check the customer email").optional().or(z.literal("")),
  customerPhone: z.string().trim().optional(),
  customerType: z.enum(["homeowner", "agency"]).default("homeowner"),
  agencyName: z.string().trim().optional(),
  address: z.string().trim().min(3, "Add the job address"),
  suburb: z.string().trim().optional(),
  category: z.string().trim().min(1, "Pick a trade category"),
  description: z.string().trim().min(3, "Describe the job"),
});

export type NewJobInput = z.input<typeof newJobSchema>;

export async function createJob(input: NewJobInput): Promise<ActionResult<{ id: string }>> {
  const session = await requireOwner();
  const parsed = newJobSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const supabase = await createClient();

  let customerId = v.customerId || null;
  if (!customerId) {
    if (!v.customerName) return { ok: false, error: "Add the customer's name" };
    const { data: customer, error } = await supabase
      .from("customers")
      .insert({
        name: v.customerName,
        email: v.customerEmail || null,
        phone: v.customerPhone || null,
        type: v.customerType,
        agency_name: v.customerType === "agency" ? v.agencyName || null : null,
      })
      .select("id")
      .single();
    if (error) return fail(error);
    customerId = customer.id;
  }

  const { data: job, error } = await supabase
    .from("jobs")
    .insert({
      customer_id: customerId,
      address: v.address,
      suburb: v.suburb || null,
      category: v.category,
      description: v.description,
      source: "manual",
      created_by: session.userId,
    })
    .select("id")
    .single();
  if (error) return fail(error);

  await supabase.from("job_financials").insert({ job_id: job.id });
  refresh();
  return { ok: true, data: { id: job.id } };
}

const editJobSchema = z.object({
  id: z.string().guid(),
  address: z.string().trim().min(3, "Add the job address"),
  suburb: z.string().trim().optional(),
  category: z.string().trim().min(1, "Pick a trade category"),
  description: z.string().trim().min(3, "Describe the job"),
});

export async function updateJob(input: z.input<typeof editJobSchema>): Promise<ActionResult> {
  await requireOwner();
  const parsed = editJobSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { id, ...v } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("jobs")
    .update({ address: v.address, suburb: v.suburb || null, category: v.category, description: v.description })
    .eq("id", id);
  if (error) return fail(error);
  refresh(id);
  return { ok: true };
}

export async function addLeadPhoto(jobId: string, storagePath: string): Promise<ActionResult> {
  const session = await requireOwner();
  if (!storagePath.startsWith(`${jobId}/lead/`)) return { ok: false, error: "Bad photo path" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("job_photos")
    .insert({ job_id: jobId, kind: "lead", storage_path: storagePath, uploaded_by: session.userId });
  if (error) return fail(error);
  refresh(jobId);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Workflow (each wraps a Postgres function that enforces the rules)
// ---------------------------------------------------------------------------
export async function offerJob(jobId: string): Promise<ActionResult<{ count: number }>> {
  await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("offer_job", { p_job_id: jobId });
  if (error) return fail(error);
  after(() => notifyNewOffer(jobId));
  refresh(jobId);
  return { ok: true, data: { count: data } };
}

export async function pickWinner(jobId: string, offerId: string, customerPrice: string): Promise<ActionResult> {
  await requireOwner();
  const cents = parseMoney(customerPrice);
  if (cents === null) return { ok: false, error: "Enter the price for the customer, e.g. 3000" };
  const supabase = await createClient();
  const { data: others } = await supabase
    .from("job_offers")
    .select("trade_id")
    .eq("job_id", jobId)
    .neq("id", offerId)
    .in("status", ["offered", "accepted"]);
  const { error } = await supabase.rpc("pick_winner", { p_offer_id: offerId, p_customer_price_cents: cents });
  if (error) return fail(error);
  after(async () => {
    await notifyWon(jobId);
    await notifyJobClosed(jobId, "lost", (others ?? []).map((o) => o.trade_id));
  });
  refresh(jobId);
  return { ok: true };
}

export async function updateFinancials(
  jobId: string,
  values: { customerPrice?: string; commissionPct?: string; upsellSharePct?: string },
): Promise<ActionResult> {
  await requireOwner();
  const patch: { customer_price_cents?: number | null; commission_pct?: number; upsell_share_pct?: number } = {};
  if (values.customerPrice !== undefined) {
    const cents = values.customerPrice.trim() === "" ? null : parseMoney(values.customerPrice);
    if (values.customerPrice.trim() !== "" && cents === null) return { ok: false, error: "Check the price" };
    patch.customer_price_cents = cents;
  }
  for (const [key, col] of [
    ["commissionPct", "commission_pct"],
    ["upsellSharePct", "upsell_share_pct"],
  ] as const) {
    const raw = values[key];
    if (raw !== undefined) {
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0 || n > 100) return { ok: false, error: "Percent must be 0–100" };
      patch[col] = n;
    }
  }
  const supabase = await createClient();
  const { error } = await supabase.from("job_financials").upsert({ job_id: jobId, ...patch });
  if (error) return fail(error);
  refresh(jobId);
  return { ok: true };
}

export async function approveJob(jobId: string): Promise<ActionResult> {
  await requireOwner();
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_job", { p_job_id: jobId });
  if (error) return fail(error);
  // Invoice sending is handled by the invoice provider (step 6/8).
  const { sendInvoiceForJob } = await import("@/lib/invoices");
  const sent = await sendInvoiceForJob(jobId);
  refresh(jobId);
  revalidatePath("/owner/money");
  return sent.ok ? { ok: true } : { ok: false, error: `Approved, but the invoice wasn't sent: ${sent.error}` };
}

export async function markPaid(jobId: string): Promise<ActionResult> {
  await requireOwner();
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_job_paid", { p_job_id: jobId });
  if (error) return fail(error);
  after(() => notifyReviewRequest(jobId));
  refresh(jobId);
  revalidatePath("/owner/money");
  return { ok: true };
}

export async function cancelJob(jobId: string, reason: string): Promise<ActionResult> {
  await requireOwner();
  const supabase = await createClient();
  const { data: before } = await supabase.from("jobs").select("assigned_trade_id, status").eq("id", jobId).single();
  const { data: openOffers } = await supabase.from("job_offers").select("trade_id").eq("job_id", jobId).in("status", ["offered", "accepted"]);
  const { error } = await supabase.rpc("cancel_job", { p_job_id: jobId, p_reason: reason });
  if (error) return fail(error);
  // Only trades whose offer was still open (now marked lost) or who were booked hear about it.
  const told = new Set((openOffers ?? []).map((o) => o.trade_id));
  if (before?.assigned_trade_id) told.add(before.assigned_trade_id);
  if (told.size) after(() => notifyJobClosed(jobId, "cancelled", [...told]));
  refresh(jobId);
  return { ok: true };
}

export async function resolveProblem(noteId: string, jobId: string): Promise<ActionResult> {
  await requireOwner();
  const supabase = await createClient();
  const { error } = await supabase.rpc("resolve_problem", { p_note_id: noteId });
  if (error) return fail(error);
  refresh(jobId);
  revalidatePath("/owner/problems");
  return { ok: true };
}

export async function createUpsellJob(
  noteId: string,
  category: string,
  description: string,
): Promise<ActionResult<{ id: string }>> {
  await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_upsell_job", {
    p_note_id: noteId,
    p_category: category,
    p_description: description,
  });
  if (error) return fail(error);
  refresh(data);
  return { ok: true, data: { id: data } };
}

// ---------------------------------------------------------------------------
// Paste a lead email (same pipeline as the inbound webhook)
// ---------------------------------------------------------------------------
export async function pasteLead(text: string): Promise<ActionResult<{ id: string }>> {
  await requireOwner();
  if (text.trim().length < 20) return { ok: false, error: "Paste the whole email" };
  const { ingestLead } = await import("@/lib/leads");
  const from = text.match(/^from:\s*(.+)$/im)?.[1]?.trim() ?? "pasted";
  const subject = text.match(/^subject:\s*(.+)$/im)?.[1]?.trim() ?? "";
  try {
    const res = await ingestLead({ providerId: null, from, subject, text, raw: { pasted: true, text } });
    if (!res.jobId) return { ok: false, error: "That doesn't look like a job request" };
    refresh(res.jobId);
    return { ok: true, data: { id: res.jobId } };
  } catch (e) {
    return fail(e);
  }
}

// ---------------------------------------------------------------------------
// Customer details and reassigning a job
// ---------------------------------------------------------------------------
const customerSchema = z.object({
  id: z.string().guid(),
  name: z.string().trim().min(1, "Add a name"),
  email: z.string().trim().email("Check the email").optional().or(z.literal("")),
  phone: z.string().trim().optional(),
  agencyName: z.string().trim().optional(),
});

export async function updateCustomer(jobId: string, input: z.input<typeof customerSchema>): Promise<ActionResult> {
  await requireOwner();
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("customers")
    .update({ name: v.name, email: v.email || null, phone: v.phone || null, agency_name: v.agencyName || null })
    .eq("id", v.id);
  if (error) return fail(error);
  refresh(jobId);
  return { ok: true };
}

export async function reassignJob(jobId: string, tradeId: string, quote: string): Promise<ActionResult> {
  await requireOwner();
  const cents = parseMoney(quote);
  if (!cents) return { ok: false, error: "Enter the new trade's price" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reassign_job", { p_job_id: jobId, p_trade_id: tradeId, p_quote_cents: cents });
  if (error) return fail(error);
  after(() => notifyWon(jobId));
  refresh(jobId);
  return { ok: true };
}

export async function followUpReview(reviewId: string, jobId: string): Promise<ActionResult> {
  await requireOwner();
  const supabase = await createClient();
  const { error } = await supabase.rpc("follow_up_review", { p_review_id: reviewId });
  if (error) return fail(error);
  refresh(jobId);
  revalidatePath("/owner/problems");
  return { ok: true };
}

export async function checkXeroPayments(): Promise<ActionResult<{ paid: number; checked: number }>> {
  await requireOwner();
  const { syncXeroPayments } = await import("@/lib/xero");
  try {
    const { paid, checked } = await syncXeroPayments();
    for (const jobId of paid) after(() => notifyReviewRequest(jobId));
    revalidatePath("/owner");
    revalidatePath("/owner/money");
    return { ok: true, data: { paid: paid.length, checked } };
  } catch (e) {
    return fail(e);
  }
}
