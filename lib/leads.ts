import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export type ParsedLead = {
  is_job_request: boolean;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  agency_name: string | null;
  address: string | null;
  suburb: string | null;
  category: string | null;
  description: string;
  confidence: number;
};

/**
 * Pull what we can out of a lead email without AI: sender name and email, an
 * Australian phone number, and a trade if the email names one. The address is
 * left for Seb to fill in. Always a draft; never offered automatically.
 */
export function parseLead(
  email: { from: string; subject: string; text: string },
  categories: { slug: string; label: string }[],
): ParsedLead {
  const body = `${email.subject}\n${email.text}`;
  const senderEmail = email.from.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/)?.[0] ?? null;
  const senderName = email.from.replace(/<[^>]*>/, "").replace(/"/g, "").trim() || null;
  const phone = body.match(/(?:\+?61\s?|0)4\d{2}[\s-]?\d{3}[\s-]?\d{3}|\(?0[2378]\)?[\s-]?\d{4}[\s-]?\d{4}/)?.[0] ?? null;
  const lower = body.toLowerCase();
  const category =
    categories.find((c) => lower.includes(c.label.toLowerCase()) || lower.includes(c.slug.replace(/_/g, " ")))?.slug ?? null;
  return {
    is_job_request: true,
    customer_name: senderName && senderName !== senderEmail ? senderName : null,
    customer_email: senderEmail,
    customer_phone: phone,
    agency_name: null,
    address: null,
    suburb: null,
    category,
    description: body.trim().slice(0, 2000),
    confidence: 0,
  };
}

/**
 * Store the email, parse it, and create a draft job (status `new`, source `email`).
 * Returns the job id, or null when the email isn't a job request.
 */
export async function ingestLead(input: {
  providerId: string | null;
  from: string;
  subject: string;
  text: string;
  raw: unknown;
}): Promise<{ jobId: string | null; inboundId: string; duplicate?: boolean }> {
  const admin = createAdminClient();

  if (input.providerId) {
    const { data: existing } = await admin.from("inbound_emails").select("id, job_id").eq("provider_id", input.providerId).maybeSingle();
    if (existing) return { jobId: existing.job_id, inboundId: existing.id, duplicate: true };
  }

  const { data: inbound, error } = await admin
    .from("inbound_emails")
    .insert({ provider_id: input.providerId, from_address: input.from, subject: input.subject, raw: input.raw as never })
    .select("id")
    .single();
  if (error) throw error;

  const { data: cats } = await admin.from("trade_categories").select("slug, label").eq("active", true).order("sort_order");
  const lead = parseLead({ from: input.from, subject: input.subject, text: input.text }, cats ?? []);
  await admin.from("inbound_emails").update({ parsed: lead as never, confidence: lead.confidence }).eq("id", inbound.id);

  if (!lead.is_job_request) return { jobId: null, inboundId: inbound.id };

  // Reuse a customer with the same email if there is one.
  let customerId: string | null = null;
  if (lead.customer_email) {
    const { data: c } = await admin.from("customers").select("id").ilike("email", lead.customer_email).maybeSingle();
    customerId = c?.id ?? null;
  }
  if (!customerId) {
    const { data: c } = await admin
      .from("customers")
      .insert({
        name: lead.customer_name ?? lead.agency_name ?? (input.from.replace(/<[^>]*>/, "").trim() || input.from),
        email: lead.customer_email,
        phone: lead.customer_phone,
        type: lead.agency_name ? "agency" : "homeowner",
        agency_name: lead.agency_name,
      })
      .select("id")
      .single();
    customerId = c?.id ?? null;
  }

  const unsure = lead.confidence < 0.7 || !lead.address || !lead.category;
  const { data: job, error: jobError } = await admin
    .from("jobs")
    .insert({
      customer_id: customerId,
      address: lead.address ?? "Address not found — check the email",
      suburb: lead.suburb,
      description: lead.description,
      category: lead.category,
      source: "email",
      inbound_email_id: inbound.id,
      attention_reason: unsure ? "Lead from email: check the details before offering" : null,
      attention_at: unsure ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (jobError) throw jobError;

  await admin.from("job_financials").insert({ job_id: job.id });
  await admin.from("inbound_emails").update({ job_id: job.id }).eq("id", inbound.id);
  return { jobId: job.id, inboundId: inbound.id };
}
