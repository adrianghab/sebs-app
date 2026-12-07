import Link from "next/link";
import { Tag } from "@/components/blocks";
import { format } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/auth";
import { inSydney } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";

export const metadata = { title: "Calendar" };

/** Agenda of booked jobs, grouped by Sydney day: easier to read on a phone than a grid. */
export default async function CalendarPage() {
  await requireOwner();
  const supabase = await createClient();
  const from = new Date(Date.now() - 7 * 864e5).toISOString();
  const { data: jobs } = await supabase
    .from("jobs")
    .select("id, ref, status, address, suburb, scheduled_start, scheduled_end, category:trade_categories ( label ), trade:trades!jobs_assigned_trade_id_fkey ( business_name )")
    .not("scheduled_start", "is", null)
    .gte("scheduled_start", from)
    .neq("status", "cancelled")
    .order("scheduled_start");

  const days = new Map<string, NonNullable<typeof jobs>>();
  for (const j of jobs ?? []) {
    const key = format(inSydney(j.scheduled_start!), "yyyy-MM-dd");
    days.set(key, [...(days.get(key) ?? []), j]);
  }
  const today = format(inSydney(new Date()), "yyyy-MM-dd");

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-2xl">Calendar</h1>
      {days.size === 0 ? <p className="text-[15px] text-charcoal">Nothing booked yet. Booked jobs show here by day.</p> : null}
      {[...days.entries()].map(([day, list]) => (
        <section key={day}>
          <h2 className={day === today ? "mb-1 text-[17px] font-semibold text-brand" : "mb-1 text-[17px] font-semibold"}>
            {day === today ? "Today, " : ""}
            {format(new Date(`${day}T12:00:00`), "EEEE d MMMM")}
          </h2>
          <ul className="divide-y border-y">
            {list.map((j) => (
              <li key={j.id}>
                <Link href={`/owner/jobs/${j.id}`} className="flex gap-3 py-3">
                  <div className="w-20 shrink-0 text-sm font-semibold">
                    {format(inSydney(j.scheduled_start!), "h:mmaaa")}
                    <br />
                    <span className="font-normal text-charcoal">to {j.scheduled_end ? format(inSydney(j.scheduled_end), "h:mmaaa") : "?"}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold leading-[22px]">{j.address}</p>
                    <p className="truncate text-sm text-charcoal">
                      {[j.suburb, j.trade?.business_name].filter(Boolean).join(", ")}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {j.category?.label ? <Tag>{j.category.label}</Tag> : null}
                      <StatusBadge status={j.status} />
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
