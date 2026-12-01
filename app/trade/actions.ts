"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireTrade } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/actions";
import { parseMoney } from "@/lib/format";
import { notifyAlternatives, notifyBooked } from "@/lib/notify";

function refresh(jobId: string) {
  revalidatePath("/trade");
  revalidatePath(`/trade/jobs/${jobId}`);
  revalidatePath("/owner");
  revalidatePath(`/owner/jobs/${jobId}`);
}

export async function quoteOffer(jobId: string, offerId: string, quote: string, note: string): Promise<ActionResult> {
  await requireTrade();
  const cents = parseMoney(quote);
  if (!cents) return { ok: false, error: "Enter your price, e.g. 2500" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_offer", {
    p_offer_id: offerId,
    p_accept: true,
    p_quote_cents: cents,
    p_note: note,
  });
  if (error) return fail(error);
  refresh(jobId);
  return { ok: true };
}

export async function declineOffer(jobId: string, offerId: string, reason: string): Promise<ActionResult> {
  await requireTrade();
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_offer", { p_offer_id: offerId, p_accept: false, p_note: reason });
  if (error) return fail(error);
  refresh(jobId);
  return { ok: true };
}

export async function pickTime(jobId: string, optionId: string): Promise<ActionResult> {
  await requireTrade();
  const supabase = await createClient();
  const { error } = await supabase.rpc("trade_pick_time", { p_option_id: optionId });
  if (error) return fail(error);
  after(() => notifyBooked(jobId));
  refresh(jobId);
  return { ok: true };
}

export async function proposeTimes(
  jobId: string,
  windows: { starts_at: string; ends_at: string }[],
): Promise<ActionResult> {
  await requireTrade();
  const supabase = await createClient();
  const { error } = await supabase.rpc("trade_propose_times", { p_job_id: jobId, p_windows: windows });
  if (error) return fail(error);
  after(() => notifyAlternatives(jobId));
  refresh(jobId);
  return { ok: true };
}

export async function startJob(jobId: string): Promise<ActionResult> {
  await requireTrade();
  const supabase = await createClient();
  const { error } = await supabase.rpc("start_job", { p_job_id: jobId });
  if (error) return fail(error);
  refresh(jobId);
  return { ok: true };
}

export async function addJobPhoto(jobId: string, kind: "before" | "after", path: string): Promise<ActionResult> {
  const session = await requireTrade();
  if (!path.startsWith(`${jobId}/${kind}/`)) return { ok: false, error: "Bad photo path" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("job_photos")
    .insert({ job_id: jobId, kind, storage_path: path, uploaded_by: session.userId });
  if (error) return fail(error);
  refresh(jobId);
  return { ok: true };
}

export async function addNote(jobId: string, kind: "note" | "upsell", body: string): Promise<ActionResult> {
  const session = await requireTrade();
  if (body.trim().length < 3) return { ok: false, error: "Write a little more" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("job_notes")
    .insert({ job_id: jobId, kind, body: body.trim(), author_id: session.userId });
  if (error) return fail(error);
  refresh(jobId);
  return { ok: true };
}

export async function flagProblem(
  jobId: string,
  kind: "cant_complete" | "return_visit",
  body: string,
): Promise<ActionResult> {
  await requireTrade();
  const supabase = await createClient();
  const { error } = await supabase.rpc("flag_problem", { p_job_id: jobId, p_kind: kind, p_body: body });
  if (error) return fail(error);
  refresh(jobId);
  revalidatePath("/owner/problems");
  return { ok: true };
}

export async function markDone(jobId: string): Promise<ActionResult> {
  await requireTrade();
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_job_done", { p_job_id: jobId });
  if (error) return fail(error);
  refresh(jobId);
  return { ok: true };
}
