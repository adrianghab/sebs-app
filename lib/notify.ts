import "server-only";
import { createElement } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { bookingInvite, sendEmail } from "@/lib/email";
import { customerLinkUrl, reviewLinkUrl } from "@/lib/customer-link";
import { firstName, jobRef, timeWindow } from "@/lib/format";
import {
  AgentRequestEmail,
  AlternativeTimesEmail,
  BookingConfirmedEmail,
  JobClosedEmail,
  JobWonEmail,
  NewOfferEmail,
  ReviewRequestEmail,
  TimesReadyEmail,
} from "@/emails/templates";

/**
 * Notification emails. Each one is best effort: a failed email never undoes the
 * workflow step that triggered it, it is only logged.
 */
async function jobWithPeople(jobId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("jobs")
    .select(
      `id, ref, address, suburb, description, category, scheduled_start, scheduled_end,
       customer:customers ( name, email ),
       category_row:trade_categories ( label ),
       trade:trades!jobs_assigned_trade_id_fkey ( business_name, profile:profiles ( full_name, email ) )`,
    )
    .eq("id", jobId)
    .single();
  return data;
}

function log(what: string, res: { ok: boolean; error?: string }) {
  if (!res.ok) console.error(`[notify] ${what} failed: ${res.error}`);
}

export async function notifyNewOffer(jobId: string) {
  const admin = createAdminClient();
  const job = await jobWithPeople(jobId);
  if (!job) return;
  const { data: offers } = await admin
    .from("job_offers")
    .select("trade:trades ( profile:profiles ( full_name, email ) )")
    .eq("job_id", jobId)
    .eq("status", "offered");
  const category = job.category_row?.label ?? "Trade";
  await Promise.all(
    (offers ?? []).map(async (o) => {
      const to = o.trade?.profile?.email;
      if (!to) return;
      log(
        "new offer",
        await sendEmail({
          to,
          subject: `New ${category.toLowerCase()} job in ${job.suburb ?? "the Northern Beaches"}`,
          react: createElement(NewOfferEmail, {
            name: firstName(o.trade?.profile?.full_name),
            category,
            suburb: job.suburb ?? job.address,
            description: job.description,
          }),
        }),
      );
    }),
  );
}

export async function notifyWon(jobId: string) {
  const job = await jobWithPeople(jobId);
  const to = job?.trade?.profile?.email;
  if (!job || !to) return;
  log(
    "won",
    await sendEmail({
      to,
      subject: `The job at ${job.address} is yours`,
      react: createElement(JobWonEmail, {
        name: firstName(job.trade?.profile?.full_name),
        category: job.category_row?.label ?? "trade",
        address: job.address,
      }),
    }),
  );
}

export async function notifyTimesReady(jobId: string) {
  const job = await jobWithPeople(jobId);
  const to = job?.trade?.profile?.email;
  if (!job || !to) return;
  log(
    "times ready",
    await sendEmail({
      to,
      subject: `Pick a time: ${job.address}`,
      react: createElement(TimesReadyEmail, { name: firstName(job.trade?.profile?.full_name), address: job.address }),
    }),
  );
}

export async function notifyAlternatives(jobId: string) {
  const job = await jobWithPeople(jobId);
  const to = job?.customer?.email;
  if (!job || !to) return;
  log(
    "alternatives",
    await sendEmail({
      to,
      subject: `${job.trade?.business_name ?? "Your tradie"} suggested new times`,
      react: createElement(AlternativeTimesEmail, {
        name: firstName(job.customer?.name),
        trade: job.trade?.business_name ?? "Your tradie",
        url: customerLinkUrl(job.id),
      }),
    }),
  );
}

export async function notifyBooked(jobId: string) {
  const job = await jobWithPeople(jobId);
  if (!job?.scheduled_start || !job.scheduled_end) return;
  const when = timeWindow(job.scheduled_start, job.scheduled_end);
  const trade = job.trade?.business_name ?? "Your tradie";
  const category = job.category_row?.label ?? "Job";
  const invite = bookingInvite({
    jobRef: jobRef(job.ref),
    title: `${category}: ${job.address}`,
    address: job.address,
    description: job.description,
    start: job.scheduled_start,
    end: job.scheduled_end,
  });
  const attachments = invite ? [invite] : undefined;

  if (job.customer?.email) {
    log(
      "booked (customer)",
      await sendEmail({
        to: job.customer.email,
        subject: `Booked: ${when}`,
        react: createElement(BookingConfirmedEmail, {
          name: firstName(job.customer.name),
          trade,
          address: job.address,
          when,
          forTrade: false,
        }),
        attachments,
      }),
    );
  }
  if (job.trade?.profile?.email) {
    log(
      "booked (trade)",
      await sendEmail({
        to: job.trade.profile.email,
        subject: `Booked: ${job.address}, ${when}`,
        react: createElement(BookingConfirmedEmail, {
          name: firstName(job.trade.profile.full_name),
          trade,
          address: job.address,
          when,
          forTrade: true,
        }),
        attachments,
      }),
    );
  }
}

/** After a job is paid: ask the customer to rate it (same ask for everyone). */
export async function notifyReviewRequest(jobId: string) {
  const job = await jobWithPeople(jobId);
  const to = job?.customer?.email;
  if (!job || !to) return;
  const res = await sendEmail({
    to,
    subject: "How did we go?",
    react: createElement(ReviewRequestEmail, {
      name: firstName(job.customer?.name),
      trade: job.trade?.business_name ?? "us",
      url: reviewLinkUrl(job.id),
    }),
  });
  log("review request", res);
  if (res.ok) await createAdminClient().from("jobs").update({ review_requested_at: new Date().toISOString() }).eq("id", jobId);
}

/** Tell the owner(s) an agent has submitted a job. */
export async function notifyAgentRequest(jobId: string, agentName: string) {
  const admin = createAdminClient();
  const [{ data: job }, { data: owners }] = await Promise.all([
    admin.from("jobs").select("id, address, suburb, description").eq("id", jobId).single(),
    admin.from("profiles").select("email").eq("role", "owner"),
  ]);
  const to = (owners ?? []).map((o) => o.email).filter((e): e is string => !!e);
  if (!job || !to.length) return;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  log(
    "agent request",
    await sendEmail({
      to,
      subject: `New request: ${job.address}${job.suburb ? `, ${job.suburb}` : ""}`,
      react: createElement(AgentRequestEmail, { agent: agentName, address: job.address, description: job.description, url: `${site}/owner/jobs/${job.id}` }),
    }),
  );
}

/** Tell specific trades a job is closed to them: `lost` (another quote won) or `cancelled`. */
export async function notifyJobClosed(jobId: string, reason: "lost" | "cancelled", tradeIds: string[]) {
  if (!tradeIds.length) return;
  const admin = createAdminClient();
  const job = await jobWithPeople(jobId);
  if (!job) return;
  const { data: trades } = await admin.from("trades").select("id, profile:profiles ( full_name, email )").in("id", tradeIds);
  const category = job.category_row?.label ?? "trade";
  await Promise.all(
    (trades ?? []).map(async (t) => {
      if (!t.profile?.email) return;
      log(
        `job ${reason}`,
        await sendEmail({
          to: t.profile.email,
          subject: reason === "lost" ? `Update on the job in ${job.suburb ?? "the Northern Beaches"}` : `Cancelled: job in ${job.suburb ?? "the Northern Beaches"}`,
          react: createElement(JobClosedEmail, { name: firstName(t.profile.full_name), category, suburb: job.suburb ?? job.address, reason }),
        }),
      );
    }),
  );
}
