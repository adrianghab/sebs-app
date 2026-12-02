import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PhotoGrid } from "@/components/photo-grid";
import { requireAgent } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signPhotos } from "@/lib/photos";
import { AGENT_STATUS } from "@/lib/agent-status";
import { jobRef, money, timeWindow } from "@/lib/format";
import { AgentPhotos } from "./agent-photos";

export const metadata = { title: "Job" };

export default async function AgentJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAgent();
  const supabase = await createClient();
  const { data: job } = await supabase.from("agent_job_view").select("*").eq("id", id).maybeSingle();
  if (!job) notFound();
  const { data: rows } = await supabase.from("job_photos").select("id, kind, storage_path").eq("job_id", id).eq("kind", "lead");
  const photos = await signPhotos(rows ?? []);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/agent" className="inline-flex items-center gap-1 text-sm font-semibold text-charcoal hover:text-brand">
        <ArrowLeft className="size-4" /> Jobs
      </Link>
      <header>
        <p className="text-sm text-muted-foreground">{jobRef(job.ref)}</p>
        <h1 className="text-2xl">{job.address}{job.suburb ? `, ${job.suburb}` : ""}</h1>
        <p className="font-semibold text-brand">{AGENT_STATUS[job.status ?? ""] ?? job.status}</p>
      </header>
      <section className="space-y-2 rounded-lg border p-4 text-sm">
        <p className="whitespace-pre-wrap">{job.description}</p>
        <dl className="grid grid-cols-2 gap-3 pt-2">
          <div>
            <dt className="text-xs text-muted-foreground">Cost</dt>
            <dd className="font-semibold">{job.price_cents != null ? money(job.price_cents) : "Quote coming"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">When</dt>
            <dd className="font-semibold">{job.scheduled_start ? timeWindow(job.scheduled_start, job.scheduled_end) : "Not booked yet"}</dd>
          </div>
          {job.trade_name ? (
            <div>
              <dt className="text-xs text-muted-foreground">Trade</dt>
              <dd className="font-semibold">{job.trade_name}</dd>
            </div>
          ) : null}
        </dl>
      </section>
      <section className="space-y-3 rounded-lg border p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base">Photos</h2>
          {["new", "offered", "quoted"].includes(job.status ?? "") ? <AgentPhotos jobId={id} /> : null}
        </div>
        <PhotoGrid photos={photos} empty="No photos yet. Two or three help the trade quote." />
      </section>
    </div>
  );
}
