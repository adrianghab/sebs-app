import "server-only";
import { generateText, Output } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

const LEAD_MODEL = process.env.LEAD_MODEL ?? "claude-haiku-5-5";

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

/** Pull a job out of a lead email. Always a draft for Seb to check; never offered automatically. */
export async function parseLead(
  email: { from: string; subject: string; text: string },
  categories: { slug: string; label: string }[],
): Promise<ParsedLead> {
  const fallback: ParsedLead = {
    is_job_request: true,
    customer_name: null,
    customer_email: email.from.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] ?? null,
    customer_phone: null,
    agency_name: null,
    address: null,
    suburb: null,
    category: null,
    description: `${email.subject}\n\n${email.text}`.trim().slice(0, 2000),
    confidence: 0,
  };
  if (!process.env.ANTHROPIC_API_KEY) return fallback;

  const slugs = categories.map((c) => c.slug) as [string, ...string[]];
  const schema = z.object({
    is_job_request: z.boolean().describe("True if this email asks for work on a property"),
    customer_name: z.string().nullable().describe("The property owner or contact person"),
    customer_email: z.string().nullable(),
    customer_phone: z.string().nullable().describe("Australian format, as written"),
    agency_name: z.string().nullable().describe("Real estate agency if the sender is an agent, e.g. Bell Property"),
    address: z.string().nullable().describe("Street address of the job, without suburb"),
    suburb: z.string().nullable().describe("Suburb, e.g. Manly, Dee Why, Freshwater"),
    category: z.enum(slugs).nullable().describe("Best matching trade, or null if unclear"),
    description: z.string().describe("What needs doing, written plainly for a tradesperson, 1-4 sentences"),
    confidence: z.number().min(0).max(1).describe("How sure you are the address and trade are right"),
  });

  try {
    const { output } = await generateText({
      model: anthropic(LEAD_MODEL),
      output: Output.object({ schema }),
      system:
        "You read job request emails for Elements Defence, an exterior cleaning business in Sydney's Northern Beaches that refers work to trades. " +
        `Trades: ${categories.map((c) => `${c.slug} (${c.label})`).join(", ")}. ` +
        "Extract the job. If the sender is a real estate agent, the customer is the agent's contact unless an owner is named. Never invent details: use null when missing.",
      prompt: `From: ${email.from}\nSubject: ${email.subject}\n\n${email.text.slice(0, 8000)}`,
    });
    return output;
  } catch (e) {
    console.error("[leads] parse failed", e);
    return fallback;
  }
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
  const lead = await parseLead({ from: input.from, subject: input.subject, text: input.text }, cats ?? []);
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
