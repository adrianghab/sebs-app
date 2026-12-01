import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionResult } from "@/lib/actions";

export type InvoiceJob = {
  invoiceId: string;
  jobId: string;
  jobRef: number;
  amountCents: number;
  description: string;
  address: string;
  customer: { name: string; email: string | null; phone: string | null } | null;
};

export interface InvoiceProvider {
  name: "manual" | "xero";
  /** Create and send the invoice. Return the external id/number if any. */
  send(job: InvoiceJob): Promise<{ externalId?: string; externalNumber?: string }>;
}

/** Seb raises the invoice himself; the app just records that it's due. */
const manualProvider: InvoiceProvider = {
  name: "manual",
  async send() {
    return {};
  },
};

async function getProvider(): Promise<InvoiceProvider> {
  if (process.env.INVOICE_PROVIDER === "xero") {
    const { xeroProvider } = await import("@/lib/xero");
    return xeroProvider;
  }
  return manualProvider;
}

/** Called after approve_job created the draft invoice row. */
export async function sendInvoiceForJob(jobId: string): Promise<ActionResult> {
  const admin = createAdminClient();
  const { data: job, error } = await admin
    .from("jobs")
    .select("id, ref, description, address, customer:customers ( name, email, phone ), invoice:invoices ( id, amount_cents, status )")
    .eq("id", jobId)
    .single();
  if (error || !job?.invoice) return { ok: false, error: error?.message ?? "No invoice for this job" };
  if (job.invoice.status !== "draft") return { ok: true };

  const provider = await getProvider();
  try {
    const result = await provider.send({
      invoiceId: job.invoice.id,
      jobId: job.id,
      jobRef: job.ref,
      amountCents: job.invoice.amount_cents,
      description: job.description,
      address: job.address,
      customer: job.customer,
    });
    await admin
      .from("invoices")
      .update({
        provider: provider.name,
        external_id: result.externalId ?? null,
        external_number: result.externalNumber ?? null,
        status: provider.name === "manual" ? "draft" : "sent",
        sent_at: provider.name === "manual" ? null : new Date().toISOString(),
        error: null,
      })
      .eq("id", job.invoice.id);
    return { ok: true };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await admin.from("invoices").update({ provider: provider.name, error: message }).eq("id", job.invoice.id);
    return { ok: false, error: message };
  }
}
