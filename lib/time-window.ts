import { TZDate } from "@date-fns/tz";
import { TIMEZONE } from "@/lib/format";

export type Slot = "morning" | "afternoon" | "day";

export const SLOTS: Record<Slot, { label: string; start: number; end: number }> = {
  morning: { label: "Morning (7–12)", start: 7, end: 12 },
  afternoon: { label: "Afternoon (12–5)", start: 12, end: 17 },
  day: { label: "All day (7–5)", start: 7, end: 17 },
};

/** "2026-12-08" + "morning" -> Sydney-local window as UTC ISO strings. */
export function slotToWindow(date: string, slot: Slot): { starts_at: string; ends_at: string } {
  const [y, m, d] = date.split("-").map(Number);
  const s = SLOTS[slot];
  const start = new TZDate(y, m - 1, d, s.start, 0, 0, TIMEZONE);
  const end = new TZDate(y, m - 1, d, s.end, 0, 0, TIMEZONE);
  return { starts_at: new Date(start.getTime()).toISOString(), ends_at: new Date(end.getTime()).toISOString() };
}

/** Next N days in Sydney as YYYY-MM-DD, starting tomorrow, skipping Sundays. */
export function upcomingDays(n = 21): string[] {
  const out: string[] = [];
  const now = new TZDate(Date.now(), TIMEZONE);
  for (let i = 1; out.length < n && i < n * 2; i++) {
    const d = new TZDate(now.getFullYear(), now.getMonth(), now.getDate() + i, 12, 0, 0, TIMEZONE);
    if (d.getDay() === 0) continue;
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  }
  return out;
}
