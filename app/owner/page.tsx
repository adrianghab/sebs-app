import Link from "next/link";
import { Plus, Search, TriangleAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { Welcome } from "@/components/welcome";
import { requireOwner } from "@/lib/auth";
import { boardJobs, categories, type BoardJob } from "@/lib/queries/owner";
import { BOARD_COLUMNS, columnFor, ownerNextStep } from "@/lib/status";
import { jobRef, money, timeWindow } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "Board" };

export default async function OwnerBoard({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await requireOwner();
  const { q = "" } = await searchParams;
  const [allJobs, cats] = await Promise.all([boardJobs(), categories()]);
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
      <Welcome name={session.profile.full_name}>
        {term ? `${jobs.length} job${jobs.length === 1 ? "" : "s"} match "${q.trim()}".` : needsYou === 0
          ? "Nothing waiting on you right now."
          : `${needsYou} job${needsYou === 1 ? "" : "s"} need${needsYou === 1 ? "s" : ""} you.`}
      </Welcome>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg">Pipeline</h2>
        <form className="relative order-last w-full sm:order-none sm:w-72" action="/owner">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input name="q" type="search" defaultValue={q} placeholder="Search address, customer, trade, ED-…" aria-label="Search jobs" className="h-11 pl-9" />
        </form>
        <Button asChild>
          <Link href="/owner/jobs/new">
            <Plus className="size-4" /> New job
          </Link>
        </Button>
      </div>

      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 md:mx-0 md:grid md:grid-cols-5 md:overflow-visible md:px-0">
        {BOARD_COLUMNS.map((col) => {
          const items = byColumn.get(col.id)!;
          return (
            <section
              key={col.id}
              aria-label={col.name}
              className="flex w-[82vw] shrink-0 snap-start flex-col rounded-lg border bg-secondary/60 md:w-auto"
            >
              <header className="flex items-center justify-between border-b px-3 py-2">
                <h3 className="text-sm">{col.name}</h3>
                <span className="text-xs font-semibold text-muted-foreground">{items.length}</span>
              </header>
              <div className="flex flex-col gap-2 p-2">
                {items.length === 0 ? (
                  <p className="px-1 py-6 text-center text-xs text-muted-foreground">Nothing here</p>
                ) : (
                  items.map((job) => (
                    <JobCard key={job.id} job={job} category={catLabel.get(job.category ?? "")} />
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

function JobCard({ job, category }: { job: BoardJob; category?: string }) {
  const next = ownerNextStep(job.status);
  const quotes = job.offers.filter((o) => o.status === "accepted").length;
  const problems = job.notes.filter(
    (n) => !n.resolved_at && (n.kind === "cant_complete" || n.kind === "return_visit"),
  ).length;
  const price = job.financials?.customer_price_cents ?? null;

  return (
    <Link
      href={`/owner/jobs/${job.id}`}
      className={cn(
        "block rounded-md border bg-card p-3 transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        (next || job.attention_reason || problems) && "border-l-4 border-l-brand-bright",
      )}
    >
      <div className="mb-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="font-semibold">{jobRef(job.ref)}</span>
        <StatusBadge status={job.status} />
      </div>
      <p className="font-heading text-sm font-bold leading-snug">
        {category ?? "No category"} · {job.suburb ?? job.address}
      </p>
      <p className="line-clamp-2 text-xs text-charcoal">{job.description}</p>
      <div className="mt-2 flex items-center justify-between text-xs">
        <span className="truncate text-muted-foreground">
          {job.trade?.business_name ?? job.customer?.agency_name ?? job.customer?.name ?? ""}
        </span>
        <span className="font-semibold">{price !== null ? money(price) : job.status === "quoted" ? `${quotes} quote${quotes === 1 ? "" : "s"}` : ""}</span>
      </div>
      {job.status === "scheduled" || job.status === "in_progress" ? (
        <p className="mt-1 text-xs text-charcoal">{timeWindow(job.scheduled_start, job.scheduled_end)}</p>
      ) : null}
      {job.attention_reason || problems || next ? (
        <p className="mt-2 flex items-start gap-1 text-xs font-semibold text-ink">
          {job.attention_reason || problems ? <TriangleAlert className="mt-px size-3.5 shrink-0 text-warning" /> : null}
          {job.attention_reason ?? (problems ? `${problems} problem${problems === 1 ? "" : "s"} reported` : next)}
        </p>
      ) : null}
    </Link>
  );
}
