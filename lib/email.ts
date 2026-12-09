import "server-only";
import type { ReactElement } from "react";
import { render } from "react-email";
import { Resend } from "resend";
import { createEvent, type DateArray } from "ics";
import { TZDate } from "@date-fns/tz";
import { TIMEZONE } from "@/lib/format";

type Attachment = { filename: string; content: string; contentType?: string };

/**
 * Sends through Resend. Without RESEND_API_KEY (local dev) it logs the email
 * instead and reports success, so flows can be tested end to end.
 */
export async function sendEmail({
  to,
  subject,
  react,
  attachments,
  replyTo,
}: {
  to: string | string[];
  subject: string;
  react: ReactElement;
  attachments?: Attachment[];
  replyTo?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const html = await render(react);
  const text = await render(react, { plainText: true });
  const from = process.env.EMAIL_FROM ?? "Elements Defence <jobs@elementsdefence.com.au>";

  if (!process.env.RESEND_API_KEY) {
    console.info(`[email:dev] to=${[to].flat().join(",")} subject="${subject}"\n${text.slice(0, 2000)}`);
    return { ok: true };
  }

  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from,
    to,
    subject,
    html,
    text,
    replyTo: replyTo ?? process.env.EMAIL_REPLY_TO,
    attachments: attachments?.map((a) => ({
      filename: a.filename,
      content: Buffer.from(a.content).toString("base64"),
      contentType: a.contentType,
    })),
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

/** .ics invite for a booked job, times written in Sydney local time. */
export function bookingInvite({
  jobRef,
  title,
  address,
  description,
  start,
  end,
}: {
  jobRef: string;
  title: string;
  address: string;
  description: string;
  start: string;
  end: string;
}): Attachment | null {
  const toArray = (iso: string): DateArray => {
    const d = new TZDate(new Date(iso), TIMEZONE);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()];
  };
  const { error, value } = createEvent({
    uid: `${jobRef}@elementsdefence.com.au`,
    title,
    location: address,
    description,
    start: toArray(start),
    startInputType: "local",
    startOutputType: "local",
    end: toArray(end),
    endInputType: "local",
    endOutputType: "local",
    organizer: { name: "Elements Defence", email: "elementsdefence@gmail.com" },
    productId: "elements-defence/app",
  });
  if (error || !value) return null;
  return { filename: `${jobRef}.ics`, content: value, contentType: "text/calendar" };
}
