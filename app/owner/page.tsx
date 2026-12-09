import Link from "next/link";
import { Plus, Search, TriangleAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { ActionPanel, Tag } from "@/components/blocks";
import { createClient } from "@/lib/supabase/server";
import { Welcome } from "@/components/welcome";
import { requireOwner } from "@/lib/auth";
import { boardJobs, categories, type BoardJob } from "@/lib/queries/owner";
import { BOARD_COLUMNS, columnFor, ownerNextStep } from "@/lib/status";
import { money, timeWindow } from "@/lib/format";

export const metadata = { title: "Board" };

export default async function OwnerBoard({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await requireOwner();
  const { q = "" } = await searchParams;
  const supabase = await createClient();
  const [allJobs, cats, tradeCount] = await Promise.all([
    boardJobs(),
    categories(),
    supabase.from("trades").select("id", { count: "exact", head: true }).eq("active", true).then((r) => r.count ?? 0),
  ]);
  const catLabel = new Map(cats.map((c) => [c.slug, c.label]));
  const term = q.trim().toLowerCase().replace(/^ed-/, "");
  const jobs = term
    ? allJobs.filter((j) =>
        [String(j.ref), j.address, j.suburb, j.description, j.customer?.name, j.customer?.agency_name, j.trade?.business_name, catLabel.get(j.category ?? "")]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(term)),
      )
    : allJobs;

  const needsYou = jobs.filter((j) => ownerNextStep(j.status) || j.attention_reason).length;
  const byColumn = new Map<string, BoardJob[]>(BOARD_COLUMNS.map((c) => [c.id, []]));
  for (const job of jobs) {
    const col = columnFor(job.status);
    if (col) byColumn.get(col)!.push(job);
  }

  return (
    <>
      <Welcome
        name={session.profile.full_name}
        action={
          <Button asChild>
            <Link href="/owner/jobs/new">
              <Plus className="size-4" /> New job
            </Link>
          </Button>
        }
      >
        {term ? `${jobs.length} job${jobs.length === 1 ? "" : "s"} match "${q.trim()}".` : needsYou === 0
          ? "Nothing waiting on you right now."
          : `${needsYou} job${needsYou === 1 ? "" : "s"} need${needsYou === 1 ? "s" : ""} you.`}
      </Welcome>

      {tradeCount === 0 ? (
        <div className="mb-6">
          <ActionPanel title="Start by adding your trades">
            <p>Jobs can only be offered to trades in the app. Add each one with their trade types; they get an email to set up their login.</p>
            <Button asChild>
              <Link href="/owner/trades">Add your trades</Link>
            </Button>
          </ActionPanel>
        </div>
      ) : null}

      <form className="relative mb-6 md:max-w-sm" action="/owner">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input name="q" type="search" defaultValue={q} placeholder="Search address, customer or trade" aria-label="Search jobs" className="h-11 pl-9" />
      </form>

      {/* Phone: statuses stack top to bottom. Tablet and up: Seb's columns side by side. */}
      <div className="space-y-7 md:grid md:grid-cols-5 md:gap-4 md:space-y-0">
        {BOARD_COLUMNS.map((col) => {
          const items = byColumn.get(col.id)!;
          return (
            <section key={col.id} aria-label={col.name} className="md:rounded-xl md:bg-muted md:p-3">
              <h2 className="mb-1 flex items-baseline gap-2 text-[17px] font-semibold md:text-[15px]">
                {col.name}
                <span className="text-sm font-normal text-charcoal">{items.length}</span>
              </h2>
              {items.length === 0 ? (
                <p className="py-3 text-sm text-charcoal">Nothing here</p>
              ) : (
                <ul className="divide-y md:divide-y-0 md:space-y-2">
                  {items.map((job) => (
                    <JobRow key={job.id} job={job} category={catLabel.get(job.category ?? "")} />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

function JobRow({ job, category }: { job: BoardJob; category?: string }) {
  const next = ownerNextStep(job.status);
  const quotes = job.offers.filter((o) => o.status === "accepted").length;
  const problems = job.notes.filter(
    (n) => !n.resolved_at && (n.kind === "cant_complete" || n.kind === "return_visit"),
  ).length;
  const price = job.financials?.customer_price_cents ?? null;
  const who = job.trade?.business_name ?? job.customer?.agency_name ?? job.customer?.name ?? null;
  const flag = job.attention_reason ?? (problems ? `${problems} problem${problems === 1 ? "" : "s"} reported` : null);

  return (
    <li>
      <Link
        href={`/owner/jobs/${job.id}`}
        className="block py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:rounded-lg md:bg-surface md:px-3"
      >
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate font-semibold leading-[22px]">{job.address}</p>
          {price !== null ? <span className="shrink-0 text-sm font-semibold tabular-nums">{money(price)}</span> : null}
        </div>
        <p className="truncate text-sm text-charcoal">
          {[job.suburb, who].filter(Boolean).join(", ")}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {category ? <Tag>{category}</Tag> : <Tag tone="warning">No trade type</Tag>}
          <StatusBadge status={job.status} />
          {job.status === "quoted" ? <Tag tone="brand">{quotes} quote{quotes === 1 ? "" : "s"}</Tag> : null}
        </div>
        {job.status === "scheduled" || job.status === "in_progress" ? (
          <p className="mt-1.5 text-sm text-charcoal">{timeWindow(job.scheduled_start, job.scheduled_end)}</p>
        ) : null}
        {flag ? (
          <p className="mt-1.5 flex items-start gap-1 text-sm font-semibold text-ink">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden /> {flag}
          </p>
        ) : next ? (
          <p className="mt-1.5 text-sm font-semibold text-brand">{next}</p>
        ) : null}
      </Link>
    </li>
  );
}
