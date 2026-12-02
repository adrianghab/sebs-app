import "server-only";
import { Invoice, LineAmountTypes, XeroClient, type Contact } from "xero-node";
import { createAdminClient } from "@/lib/supabase/admin";
import type { InvoiceProvider } from "@/lib/invoices";
import { jobRef } from "@/lib/format";

// Apps created after 2 March 2026 must use Xero's granular scopes.
const SCOPES = (process.env.XERO_SCOPES ?? "openid profile email offline_access accounting.invoices accounting.contacts").split(" ");

export function xeroConfigured(): boolean {
  return Boolean(process.env.XERO_CLIENT_ID && process.env.XERO_CLIENT_SECRET);
}

export function newXeroClient(state?: string): XeroClient {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return new XeroClient({
    clientId: process.env.XERO_CLIENT_ID!,
    clientSecret: process.env.XERO_CLIENT_SECRET!,
    redirectUris: [`${site}/api/xero/callback`],
    scopes: SCOPES,
    state,
  });
}

export async function saveXeroConnection(xero: XeroClient) {
  const tenants = await xero.updateTenants(false);
  const tenant = tenants[0];
  if (!tenant) throw new Error("No Xero organisation was connected");
  await createAdminClient()
    .from("integration_tokens")
    .upsert({ provider: "xero", tenant_id: tenant.tenantId, token_set: xero.readTokenSet() as never, updated_at: new Date().toISOString() });
  return tenant.tenantName as string;
}

export async function xeroStatus(): Promise<{ connected: boolean; updatedAt?: string }> {
  const { data } = await createAdminClient().from("integration_tokens").select("updated_at").eq("provider", "xero").maybeSingle();
  return data ? { connected: true, updatedAt: data.updated_at } : { connected: false };
}

/** A ready client with a fresh access token, plus the tenant id. */
async function connectedClient(): Promise<{ xero: XeroClient; tenantId: string }> {
  const admin = createAdminClient();
  const { data } = await admin.from("integration_tokens").select("*").eq("provider", "xero").maybeSingle();
  if (!data?.tenant_id) throw new Error("Xero isn't connected. Connect it on the Money page.");
  const xero = newXeroClient();
  await xero.initialize();
  const tokens = data.token_set as { refresh_token?: string; expires_at?: number };
  xero.setTokenSet(tokens as never);
  const expiresAt = (tokens.expires_at ?? 0) * 1000;
  if (!expiresAt || expiresAt < Date.now() + 60_000) {
    const fresh = await xero.refreshWithRefreshToken(process.env.XERO_CLIENT_ID, process.env.XERO_CLIENT_SECRET, tokens.refresh_token);
    await admin
      .from("integration_tokens")
      .update({ token_set: fresh as never, updated_at: new Date().toISOString() })
      .eq("provider", "xero");
  }
  return { xero, tenantId: data.tenant_id };
}

async function findOrCreateContact(xero: XeroClient, tenantId: string, customer: { name: string; email: string | null; phone: string | null }) {
  const term = customer.email ?? customer.name;
  const found = await xero.accountingApi.getContacts(tenantId, undefined, undefined, undefined, undefined, 1, false, true, term);
  const match = found.body.contacts?.find(
    (c) => (customer.email && c.emailAddress?.toLowerCase() === customer.email.toLowerCase()) || c.name === customer.name,
  );
  if (match?.contactID) return match.contactID;
  const contact: Contact = {
    name: customer.name,
    emailAddress: customer.email ?? undefined,
    phones: customer.phone ? [{ phoneType: "MOBILE" as never, phoneNumber: customer.phone }] : undefined,
  };
  const created = await xero.accountingApi.createContacts(tenantId, { contacts: [contact] });
  const id = created.body.contacts?.[0]?.contactID;
  if (!id) throw new Error("Couldn't create the Xero contact");
  return id;
}

export const xeroProvider: InvoiceProvider = {
  name: "xero",
  async send(job) {
    if (!job.customer) throw new Error("The job has no customer");
    const { xero, tenantId } = await connectedClient();
    const contactID = await findOrCreateContact(xero, tenantId, job.customer);
    const due = new Date(Date.now() + Number(process.env.XERO_DUE_DAYS ?? 14) * 864e5).toISOString().slice(0, 10);
    const invoice: Invoice = {
      type: Invoice.TypeEnum.ACCREC,
      contact: { contactID },
      date: new Date().toISOString().slice(0, 10),
      dueDate: due,
      reference: jobRef(job.jobRef),
      lineAmountTypes: LineAmountTypes.Inclusive,
      status: Invoice.StatusEnum.AUTHORISED,
      lineItems: [
        {
          description: `${job.description}\n${job.address}`,
          quantity: 1,
          unitAmount: job.amountCents / 100,
          accountCode: process.env.XERO_SALES_ACCOUNT ?? "200",
        },
      ],
    };
    const created = await xero.accountingApi.createInvoices(tenantId, { invoices: [invoice] }, true, undefined, `ed-${job.invoiceId}`);
    const result = created.body.invoices?.[0];
    if (!result?.invoiceID) throw new Error("Xero didn't return an invoice");
    if (job.customer.email) {
      // Xero sends it from Seb's organisation with his branding and payment details.
      await xero.accountingApi.emailInvoice(tenantId, result.invoiceID, {});
    }
    return { externalId: result.invoiceID, externalNumber: result.invoiceNumber };
  },
};

/**
 * Check sent Xero invoices and mark their jobs paid once Xero says PAID.
 * Pass Xero invoice ids (from a webhook) or leave empty to check every sent invoice.
 */
export async function syncXeroPayments(invoiceIds?: string[]): Promise<{ checked: number; paid: string[] }> {
  const admin = createAdminClient();
  let query = admin.from("invoices").select("job_id, external_id").eq("provider", "xero").eq("status", "sent").not("external_id", "is", null);
  if (invoiceIds?.length) query = query.in("external_id", invoiceIds);
  const { data: rows } = await query;
  if (!rows?.length) return { checked: 0, paid: [] };

  const { xero, tenantId } = await connectedClient();
  const paid: string[] = [];
  for (let i = 0; i < rows.length; i += 50) {
    const batch = rows.slice(i, i + 50);
    const res = await xero.accountingApi.getInvoices(tenantId, undefined, undefined, undefined, batch.map((r) => r.external_id!));
    for (const inv of res.body.invoices ?? []) {
      if (String(inv.status) !== "PAID") continue;
      const row = batch.find((r) => r.external_id === inv.invoiceID);
      if (!row) continue;
      const { data: changed } = await admin.rpc("system_mark_job_paid", { p_job_id: row.job_id });
      if (changed) paid.push(row.job_id);
    }
  }
  return { checked: rows.length, paid };
}
