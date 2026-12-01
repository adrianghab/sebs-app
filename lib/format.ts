import { TZDate } from "@date-fns/tz";
import { format, formatDistanceToNowStrict } from "date-fns";

export const TIMEZONE = "Australia/Sydney";

const aud = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: "AUD",
  maximumFractionDigits: 0,
});
const audCents = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" });

/** 300000 -> "$3,000". Shows cents only when there are any. */
export function money(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "—";
  return cents % 100 === 0 ? aud.format(cents / 100) : audCents.format(cents / 100);
}

/** "3,000" or "3000.50" -> 300000 / 300050. Returns null when empty or invalid. */
export function parseMoney(input: string | null | undefined): number | null {
  if (!input) return null;
  const cleaned = input.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(parseFloat(cleaned) * 100);
}

export function inSydney(date: string | Date): TZDate {
  return new TZDate(new Date(date), TIMEZONE);
}

/** "Mon 8 Dec, 8:00am" in Sydney time. */
export function dateTime(date: string | Date | null | undefined): string {
  if (!date) return "—";
  return format(inSydney(date), "EEE d MMM, h:mmaaa");
}

export function dateOnly(date: string | Date | null | undefined): string {
  if (!date) return "—";
  return format(inSydney(date), "EEE d MMM yyyy");
}

/** "Mon 8 Dec, 8:00am – 12:00pm" */
export function timeWindow(start: string | null | undefined, end: string | null | undefined): string {
  if (!start) return "Not booked";
  if (!end) return dateTime(start);
  return `${dateTime(start)} – ${format(inSydney(end), "h:mmaaa")}`;
}

export function ago(date: string | Date | null | undefined): string {
  if (!date) return "";
  return `${formatDistanceToNowStrict(new Date(date))} ago`;
}

export function jobRef(ref: number | null | undefined): string {
  return ref ? `ED-${ref}` : "";
}

export function firstName(name: string | null | undefined): string {
  return (name ?? "").trim().split(/\s+/)[0] || "there";
}
