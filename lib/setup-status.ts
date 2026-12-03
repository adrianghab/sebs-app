import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { xeroConfigured, xeroStatus } from "@/lib/xero";

export type CheckState = "ok" | "todo" | "problem";
export type SetupCheck = { key: string; label: string; state: CheckState; detail: string; fix?: string };

/** True when a value is missing or still one of the deploy placeholders. */
function unset(v: string | undefined): boolean {
  if (!v) return true;
  return /placeholder|replace|change-me|changeme|xxx|^todo$/i.test(v);
}

/**
 * What is and isn't connected yet, for the owner's Settings page.
 * Never returns secret values, only whether they are present.
 */
export async function setupChecks(): Promise<SetupCheck[]> {
  const env = process.env;
  const checks: SetupCheck[] = [];

  // Database: storage bucket and the stale-offer schedule exist.
  let bucket = false;
  try {
    const { data } = await createAdminClient().storage.getBucket("job-photos");
    bucket = Boolean(data);
  } catch {
    bucket = false;
  }
  checks.push({
    key: "storage",
    label: "Photo storage",
    state: bucket ? "ok" : "problem",
    detail: bucket ? "Job photos are stored privately in Supabase." : "The job-photos bucket is missing, so photo uploads will fail.",
    fix: bucket ? undefined : "Run supabase/setup.sql (or supabase db push) on the project.",
  });

  const linkSecret = env.CUSTOMER_LINK_SECRET;
  const linkOk = !unset(linkSecret) && (linkSecret?.length ?? 0) >= 32;
  checks.push({
    key: "links",
    label: "Customer booking and rating links",
    state: linkOk ? "ok" : "problem",
    detail: linkOk ? "Links sent to customers are signed and expire." : "Customer links can't be made until a secret is set.",
    fix: linkOk ? undefined : "Set CUSTOMER_LINK_SECRET in Vercel to 32+ random characters.",
  });

  const emailOk = !unset(env.RESEND_API_KEY);
  checks.push({
    key: "email",
    label: "Sending emails",
    state: emailOk ? "ok" : "todo",
    detail: emailOk
      ? `Emails go out from ${env.EMAIL_FROM ?? "the default sender"}; replies go to ${env.EMAIL_REPLY_TO ?? "nobody"}.`
      : "Emails to trades and customers are not being sent yet (they are only logged).",
    fix: emailOk ? undefined : "Create a Resend account, verify the sending domain, set RESEND_API_KEY and EMAIL_FROM.",
  });

  const inboundOk = !unset(env.RESEND_WEBHOOK_SECRET) && emailOk;
  checks.push({
    key: "inbound",
    label: "Lead emails become draft jobs",
    state: inboundOk ? "ok" : "todo",
    detail: inboundOk ? "Emails forwarded to the leads address appear as draft jobs." : "Not connected. You can still paste a lead on New job.",
    fix: inboundOk ? undefined : "In Resend, add an inbound address with webhook /api/inbound and set RESEND_WEBHOOK_SECRET.",
  });

  const provider = env.INVOICE_PROVIDER === "xero" ? "xero" : "manual";
  if (provider === "manual") {
    checks.push({
      key: "xero",
      label: "Invoices",
      state: "todo",
      detail: "Manual: approving a job records the invoice here and you raise it in Xero yourself.",
      fix: "To send invoices from the app, create a Xero app, set XERO_CLIENT_ID, XERO_CLIENT_SECRET and INVOICE_PROVIDER=xero, then connect on Money.",
    });
  } else {
    const configured = xeroConfigured();
    const status = configured ? await xeroStatus().catch(() => ({ connected: false })) : { connected: false };
    checks.push({
      key: "xero",
      label: "Invoices (Xero)",
      state: status.connected ? "ok" : "problem",
      detail: status.connected ? "Approved jobs are invoiced in Xero automatically." : "Xero is selected but not connected, so approving a job can't raise the invoice.",
      fix: status.connected ? undefined : configured ? "Go to Money and press Connect Xero." : "Set XERO_CLIENT_ID and XERO_CLIENT_SECRET in Vercel.",
    });
    const syncOk = !unset(env.XERO_WEBHOOK_KEY) && !unset(env.CRON_SECRET);
    checks.push({
      key: "xero-sync",
      label: "Paid invoices update automatically",
      state: syncOk ? "ok" : "todo",
      detail: syncOk ? "When a customer pays in Xero the job is marked paid within a day (hourly on Vercel Pro)." : "Use the Check Xero for payments button on Money until this is set up.",
      fix: syncOk ? undefined : "Add the Xero webhook (/api/xero/webhook), set XERO_WEBHOOK_KEY and CRON_SECRET.",
    });
  }

  const reviewOk = !unset(env.GOOGLE_REVIEW_URL);
  checks.push({
    key: "reviews",
    label: "Google review link",
    state: reviewOk ? "ok" : "todo",
    detail: reviewOk ? "Customers get your Google review link after rating a job." : "Customers can rate jobs, but there's no Google review link to send them to yet.",
    fix: reviewOk ? undefined : "Copy the link from Google Business Profile > Ask for reviews and set GOOGLE_REVIEW_URL.",
  });

  return checks;
}
