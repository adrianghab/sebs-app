import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Navigation } from "lucide-react";
import { PhotoGrid } from "@/components/photo-grid";
import { requireTrade } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { categoryLabels, tradeJob } from "@/lib/queries/trade";
import { signPhotos } from "@/lib/photos";
import { dateTime, money, timeWindow } from "@/lib/format";
import {
  DeclineButton,
  DoneButton,
  JobPhotoButtons,
  NoteForm,
  PickTime,
  ProblemButton,
  QuoteForm,
  StartJobButton,
} from "./trade-client";

export const metadata = { title: "Job" };

export default async function TradeJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireTrade();
  const job = await tradeJob(id);
  if (!job || !job.id) notFound();

  const supabase = await createClient();
  const [labels, { data: photoRows }, { data: times }, { data: notes }] = await Promise.all([
    categoryLabels(),
    supabase.from("job_photos").select("id, kind, storage_path").eq("job_id", id).order("created_at"),
    supabase.from("time_options").select("id, starts_at, ends_at, proposed_by, selected").eq("job_id", id).order("starts_at"),
    supabase.from("job_notes").select("id, kind, body, created_at").eq("job_id", id).eq("author_id", session.userId).order("created_at"),
  ]);
  const photos = await signPhotos(photoRows ?? []);
  const status = job.trade_status;
  const open = status === "open" && job.offer_id;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.address ?? "")}`;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/trade" className="inline-flex items-center gap-1 text-sm font-semibold text-charcoal hover:text-brand">
        <ArrowLeft className="size-4" /> Jobs
      </Link>

      <header className="space-y-1">
        <h1 className="text-2xl">
          {labels.get(job.category ?? "") ?? "Job"} · {job.suburb ?? ""}
        </h1>
        <a href={mapsUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sm text-brand">
          <MapPin className="size-4" /> {job.address} <Navigation className="size-3.5" />
        </a>
        <p className="text-sm text-muted-foreground">Customer: {job.customer_name ?? "—"}</p>
      </header>

      <Card title="The job">
        <p className="whitespace-pre-wrap text-sm">{job.description}</p>
      </Card>

      <Card title="Photos">
        <PhotoGrid photos={photos} empty="No photos." />
      </Card>

      {open ? (
        <Card title={job.offer_status === "accepted" ? "Your quote" : "Quote this job"}>
          <QuoteForm jobId={id} offerId={job.offer_id!} existing={job.my_quote_cents} existingNote={job.my_quote_note} />
          {job.offer_status === "offered" ? <DeclineButton jobId={id} offerId={job.offer_id!} /> : null}
        </Card>
      ) : null}

      {status === "closed" ? (
        <Card title="Closed">
          <p className="text-sm">
            {job.cancelled
              ? "This job was cancelled."
              : job.offer_status === "declined"
                ? "You passed on this one."
                : "This one went to another trade. Thanks for quoting."}
          </p>
        </Card>
      ) : null}

      {job.is_mine ? (
        <Card title="Your job">
          <p className="mb-3 text-sm">
            Agreed price: <strong>{money(job.agreed_quote_cents)}</strong>
            {job.scheduled_start ? (
              <>
                <br />
                Booked: <strong>{timeWindow(job.scheduled_start, job.scheduled_end)}</strong>
              </>
            ) : null}
          </p>

          {status === "accepted" ? (
            <PickTime
              jobId={id}
              options={(times ?? []).filter((t) => t.proposed_by === "customer")}
              proposed={(times ?? []).filter((t) => t.proposed_by === "trade")}
            />
          ) : null}

          {status === "scheduled" ? <StartJobButton jobId={id} /> : null}

          {status === "in_progress" ? (
            <div className="space-y-4">
              <JobPhotoButtons jobId={id} />
              <DoneButton jobId={id} hasAfter={photos.some((p) => p.kind === "after")} />
              <ProblemButton jobId={id} />
            </div>
          ) : null}

          {status === "done" ? <p className="text-sm">Marked done. Seb is checking it and will invoice the customer.</p> : null}
          {status === "invoiced" ? <p className="text-sm">Invoiced. Waiting on the customer to pay.</p> : null}
          {status === "paid" ? <p className="text-sm">Paid. Thanks for a great job.</p> : null}
        </Card>
      ) : null}

      {job.is_mine && ["scheduled", "in_progress", "done"].includes(status ?? "") ? (
        <Card title="Notes for Seb">
          {notes?.length ? (
            <ul className="mb-4 space-y-2">
              {notes.map((n) => (
                <li key={n.id} className="rounded-md bg-secondary p-2 text-sm">
                  <span className="text-xs text-muted-foreground">
                    {dateTime(n.created_at)} · {n.kind === "upsell" ? "Other work" : n.kind === "note" ? "Note" : "Problem"}
                  </span>
                  <p>{n.body}</p>
                </li>
              ))}
            </ul>
          ) : null}
          <NoteForm jobId={id} />
        </Card>
      ) : null}
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="text-base">{title}</h2>
      {children}
    </section>
  );
}
