import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Welcome } from "@/components/welcome";
import { requireAgent } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AGENT_STATUS } from "@/lib/agent-status";
import { jobRef, money, timeWindow } from "@/lib/format";

export const metadata = { title: "Jobs" };

export default async function AgentHome() {
  const session = await requireAgent();
  const supabase = await createClient();
  const { data: jobs } = await supabase.from("agent_job_view").select("*").order("created_at", { ascending: false });
  const open = (jobs ?? []).filter((j) => !["paid", "cancelled"].includes(j.status ?? ""));
  const closed = (jobs ?? []).filter((j) => ["paid", "cancelled"].includes(j.status ?? ""));

  return (
    <div className="mx-auto max-w-2xl">
      <Welcome name={session.profile.full_name}>
        {open.length ? `${open.length} job${open.length === 1 ? "" : "s"} in progress.` : "No open jobs. Send one through any time."}
      </Welcome>
      <Button asChild size="lg" className="mb-6 h-12 w-full">
        <Link href="/agent/jobs/new">
          <Plus className="size-4" /> New request
        </Link>
      </Button>
      <JobList title="Open" jobs={open} empty="Nothing open." />
      {closed.length ? <JobList title="Finished" jobs={closed} /> : null}
    </div>
  );
}

type Row = { id: string | null; ref: number | null; address: string | null; suburb: string | null; status: string | null; price_cents: number | null; scheduled_start: string | null; scheduled_end: string | null };

function JobList({ title, jobs, empty }: { title: string; jobs: Row[]; empty?: string }) {
  return (
    <section className="mb-6">
      <h2 className="mb-1 text-[17px] font-semibold">{title}</h2>
      {jobs.length ? (
        <ul className="divide-y border-y">
          {jobs.map((j) => (
            <li key={j.id}>
              <Link href={`/agent/jobs/${j.id}`} className="flex items-center gap-3 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold leading-[22px]">{j.address}</p>
                  <p className="text-sm text-charcoal">{j.suburb}</p>
                  <p className="text-sm font-semibold text-brand">{AGENT_STATUS[j.status ?? ""] ?? j.status}</p>
                  {j.scheduled_start ? <p className="text-sm text-charcoal">{timeWindow(j.scheduled_start, j.scheduled_end)}</p> : null}
                  <p className="text-xs text-charcoal">{jobRef(j.ref)}</p>
                </div>
                {j.price_cents != null ? <span className="shrink-0 font-semibold tabular-nums">{money(j.price_cents)}</span> : null}
                <ChevronRight className="size-5 shrink-0 text-mist" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}
