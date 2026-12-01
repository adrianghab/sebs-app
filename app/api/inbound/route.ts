import { NextResponse, type NextRequest } from "next/server";
import { Resend } from "resend";
import { ingestLead } from "@/lib/leads";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Resend inbound webhook (event: email.received).
 * The event carries metadata only, so the body and attachments are fetched by id.
 * Seb forwards lead emails to the receiving address; each becomes a draft job.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  const apiKey = process.env.RESEND_API_KEY;
  if (!secret || !apiKey) return NextResponse.json({ error: "Inbound email not configured" }, { status: 503 });

  const payload = await request.text();
  const resend = new Resend(apiKey);
  let event: { type: string; data: { email_id?: string } };
  try {
    event = resend.webhooks.verify({
      payload,
      headers: {
        id: request.headers.get("svix-id") ?? "",
        timestamp: request.headers.get("svix-timestamp") ?? "",
        signature: request.headers.get("svix-signature") ?? "",
      },
      webhookSecret: secret,
    }) as unknown as typeof event;
  } catch {
    return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  }

  if (event.type !== "email.received" || !event.data.email_id) return NextResponse.json({ ignored: true });

  const { data: email, error } = await resend.emails.receiving.get(event.data.email_id);
  if (error || !email) return NextResponse.json({ error: error?.message ?? "Email not found" }, { status: 502 });

  const text = email.text ?? (email.html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const result = await ingestLead({
    providerId: email.id,
    from: email.from,
    subject: email.subject ?? "",
    text,
    raw: { from: email.from, to: email.to, subject: email.subject, text, created_at: email.created_at },
  });

  // Image attachments become lead photos (best effort).
  if (result.jobId && !result.duplicate && email.attachments?.length) {
    await saveImageAttachments(resend, email.id, result.jobId).catch((e) => console.error("[inbound] attachments", e));
  }
  return NextResponse.json({ ok: true, jobId: result.jobId });
}

async function saveImageAttachments(resend: Resend, emailId: string, jobId: string) {
  const { data } = await resend.emails.receiving.attachments.list({ emailId });
  const admin = createAdminClient();
  for (const a of (data?.data ?? []).slice(0, 8)) {
    if (!a.content_type?.startsWith("image/") || !a.download_url) continue;
    const res = await fetch(a.download_url);
    if (!res.ok) continue;
    const ext = a.content_type.split("/")[1]?.replace("jpeg", "jpg") ?? "jpg";
    const path = `${jobId}/lead/${crypto.randomUUID()}.${ext}`;
    const { error } = await admin.storage.from("job-photos").upload(path, await res.arrayBuffer(), { contentType: a.content_type });
    if (!error) await admin.from("job_photos").insert({ job_id: jobId, kind: "lead", storage_path: path });
  }
}
