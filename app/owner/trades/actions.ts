"use server";

import { createElement } from "react";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/actions";
import { sendEmail } from "@/lib/email";
import { firstName } from "@/lib/format";
import { AgentWelcomeEmail, TradeWelcomeEmail } from "@/emails/templates";
import { setupLink } from "@/lib/auth-links";

const tradeSchema = z.object({
  fullName: z.string().trim().min(2, "Add their name"),
  email: z.string().trim().toLowerCase().email("Check the email"),
  businessName: z.string().trim().min(2, "Add the business name"),
  phone: z.string().trim().optional(),
  categories: z.array(z.string()).min(1, "Pick at least one trade"),
  licenceNo: z.string().trim().optional(),
  insuranceExpiry: z.string().trim().optional(),
  abn: z.string().trim().optional(),
});
export type TradeInput = z.input<typeof tradeSchema>;

/**
 * Creates the login (they choose a password from the setup link in the welcome email), the trade row,
 * and sends a welcome email. Uses the service role because it creates an auth user.
 */
export async function addTrade(input: TradeInput): Promise<ActionResult> {
  await requireOwner();
  const parsed = tradeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const admin = createAdminClient();

  let userId: string | undefined;
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: v.email,
    email_confirm: true,
    user_metadata: { full_name: v.fullName },
  });
  if (createError) {
    // Already has a login (e.g. was removed earlier): reuse it.
    const { data: existing } = await admin.from("profiles").select("id").eq("email", v.email).maybeSingle();
    if (!existing) return fail(createError);
    userId = existing.id;
  } else {
    userId = created.user.id;
  }

  await admin.from("profiles").update({ full_name: v.fullName, phone: v.phone || null }).eq("id", userId);
  const { error } = await admin.from("trades").upsert(
    {
      profile_id: userId,
      business_name: v.businessName,
      categories: v.categories,
      phone: v.phone || null,
      licence_no: v.licenceNo || null,
      insurance_expiry: v.insuranceExpiry || null,
      abn: v.abn || null,
      active: true,
    },
    { onConflict: "profile_id" },
  );
  if (error) return fail(error);

  const mail = await sendEmail({
    to: v.email,
    subject: "You're set up on the Elements Defence app",
    react: createElement(TradeWelcomeEmail, { name: firstName(v.fullName), business: v.businessName, setupUrl: await setupLink(v.email) }),
  });
  revalidatePath("/owner/trades");
  return mail.ok ? { ok: true } : { ok: false, error: `Added, but the welcome email failed: ${mail.error}` };
}

const editSchema = z.object({
  id: z.string().guid(),
  businessName: z.string().trim().min(2),
  phone: z.string().trim().optional(),
  categories: z.array(z.string()).min(1, "Pick at least one trade"),
  licenceNo: z.string().trim().optional(),
  insuranceExpiry: z.string().trim().optional(),
  abn: z.string().trim().optional(),
  active: z.boolean(),
});

export async function updateTrade(input: z.input<typeof editSchema>): Promise<ActionResult> {
  await requireOwner();
  const parsed = editSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("trades")
    .update({
      business_name: v.businessName,
      phone: v.phone || null,
      categories: v.categories,
      licence_no: v.licenceNo || null,
      insurance_expiry: v.insuranceExpiry || null,
      abn: v.abn || null,
      active: v.active,
    })
    .eq("id", v.id);
  if (error) return fail(error);
  revalidatePath("/owner/trades");
  return { ok: true };
}

export async function addCategory(label: string): Promise<ActionResult> {
  await requireOwner();
  const clean = label.trim();
  const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  if (!slug) return { ok: false, error: "Enter a trade name" };
  const supabase = await createClient();
  const { error } = await supabase.from("trade_categories").insert({ slug, label: clean });
  if (error) return fail(error.code === "23505" ? { message: "That trade already exists" } : error);
  revalidatePath("/owner/trades");
  return { ok: true };
}

const agentSchema = z.object({
  fullName: z.string().trim().min(2, "Add their name"),
  email: z.string().trim().toLowerCase().email("Check the email"),
  agencyName: z.string().trim().min(2, "Add the agency"),
  phone: z.string().trim().optional(),
});

/** Agent login: creates their customer record (type agency) and links the login to it. */
export async function addAgent(input: z.input<typeof agentSchema>): Promise<ActionResult> {
  await requireOwner();
  const parsed = agentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const admin = createAdminClient();

  let userId: string;
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: v.email,
    email_confirm: true,
    user_metadata: { full_name: v.fullName },
  });
  if (createError) {
    const { data: existing } = await admin.from("profiles").select("id, role").eq("email", v.email).maybeSingle();
    if (!existing) return fail(createError);
    if (existing.role !== "agent") return { ok: false, error: "That email already has a different kind of login" };
    userId = existing.id;
  } else {
    userId = created.user.id;
  }
  await admin.from("profiles").update({ role: "agent", full_name: v.fullName, phone: v.phone || null }).eq("id", userId);

  // Reuse their customer record if they're already a customer.
  let customerId: string | null = null;
  const { data: existingCustomer } = await admin.from("customers").select("id").ilike("email", v.email).maybeSingle();
  if (existingCustomer) {
    customerId = existingCustomer.id;
    await admin.from("customers").update({ type: "agency", agency_name: v.agencyName }).eq("id", customerId);
  } else {
    const { data: c, error } = await admin
      .from("customers")
      .insert({ name: `${v.fullName} (${v.agencyName})`, email: v.email, phone: v.phone || null, type: "agency", agency_name: v.agencyName })
      .select("id")
      .single();
    if (error) return fail(error);
    customerId = c.id;
  }
  const { error } = await admin.from("agents").upsert({ profile_id: userId, customer_id: customerId, active: true }, { onConflict: "profile_id" });
  if (error) return fail(error);

  const mail = await sendEmail({
    to: v.email,
    subject: "Your Elements Defence login",
    react: createElement(AgentWelcomeEmail, { name: firstName(v.fullName), setupUrl: await setupLink(v.email) }),
  });
  revalidatePath("/owner/trades");
  return mail.ok ? { ok: true } : { ok: false, error: `Added, but the welcome email failed: ${mail.error}` };
}

export async function setAgentActive(agentId: string, active: boolean): Promise<ActionResult> {
  await requireOwner();
  const supabase = await createClient();
  const { error } = await supabase.from("agents").update({ active }).eq("id", agentId);
  if (error) return fail(error);
  revalidatePath("/owner/trades");
  return { ok: true };
}

/** Sends a fresh welcome email with a new set-up link (theirs expired or got lost). */
export async function resendLoginEmail(profileId: string): Promise<ActionResult> {
  await requireOwner();
  if (!z.string().guid().safeParse(profileId).success) return { ok: false, error: "Unknown person" };
  const admin = createAdminClient();
  const { data: person } = await admin.from("profiles").select("email, full_name, role").eq("id", profileId).maybeSingle();
  if (!person?.email) return { ok: false, error: "They have no email on file" };
  const setupUrl = await setupLink(person.email);
  let react;
  if (person.role === "agent") {
    react = createElement(AgentWelcomeEmail, { name: firstName(person.full_name), setupUrl });
  } else {
    const { data: trade } = await admin.from("trades").select("business_name").eq("profile_id", profileId).maybeSingle();
    react = createElement(TradeWelcomeEmail, { name: firstName(person.full_name), business: trade?.business_name ?? "Your business", setupUrl });
  }
  const mail = await sendEmail({ to: person.email, subject: "Set up your Elements Defence login", react });
  return mail.ok ? { ok: true } : { ok: false, error: mail.error ?? "Email failed" };
}
