import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Navigation } from "lucide-react";
import { PhotoGrid } from "@/components/photo-grid";
import { ActionPanel, Section, StatusNote, Tag } from "@/components/blocks";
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

      <header className="space-y-2">
        <div>
          <h1 className="text-2xl leading-[30px]">{job.address}</h1>
          <p className="text-[15px] text-charcoal">{job.suburb}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {job.category ? <Tag>{labels.get(job.category) ?? job.category}</Tag> : null}
          {job.customer_name ? <Tag>For {job.customer_name}</Tag> : null}
        </div>
        <a href={mapsUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand">
          <Navigation className="size-4" aria-hidden /> Directions
        </a>
      </header>

      <NextAction status={status} offerStatus={job.offer_status} cancelled={!!job.cancelled} window={job.scheduled_start ? timeWindow(job.scheduled_start, job.scheduled_end) : null} jobId={id} />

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


      {job.is_mine ? (
        <Card title="Your job">
          <p className="mb-3 text-[15px]">
            Agreed price: <strong className="tabular-nums">{money(job.agreed_quote_cents)}</strong>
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

          {status === "in_progress" ? (
            <div className="space-y-4">
              <JobPhotoButtons jobId={id} />
              <DoneButton jobId={id} hasAfter={photos.some((p) => p.kind === "after")} />
              <ProblemButton jobId={id} />
            </div>
          ) : null}

        </Card>
      ) : null}

      {job.is_mine && ["scheduled", "in_progress", "done"].includes(status ?? "") ? (
        <Card title="Notes for Seb">
          {notes?.length ? (
            <ul className="mb-4 space-y-2">
              {notes.map((n) => (
                <li key={n.id} className="rounded-lg bg-muted p-3 text-sm">
                  <span className="flex items-center gap-2 text-xs text-charcoal">
                    <Tag tone={n.kind === "upsell" ? "brand" : n.kind === "note" ? "neutral" : "warning"}>{n.kind === "upsell" ? "Other work" : n.kind === "note" ? "Note" : "Problem"}</Tag>
                    {dateTime(n.created_at)}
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
    <Section title={title}>
      <div className="space-y-3">{children}</div>
    </Section>
  );
}

/** The one thing to do now, as the solid brand panel (DESIGN.md). */
function NextAction({
  status,
  offerStatus,
  cancelled,
  window,
  jobId,
}: {
  status: string | null;
  offerStatus: string | null;
  cancelled: boolean;
  window: string | null;
  jobId: string;
}) {
  if (status === "open" && offerStatus === "offered")
    return <ActionPanel title="Send Seb your quote"><p>Put your price in under Quote this job. Seb picks a winner and you&apos;ll get an email either way.</p></ActionPanel>;
  if (status === "open") return <StatusNote title="Quote sent. Waiting on Seb to pick." />;
  if (status === "accepted")
    return <ActionPanel title="You won it. Pick a time"><p>Choose one of the customer&apos;s times under Your job, or suggest others.</p></ActionPanel>;
  if (status === "scheduled")
    return (
      <ActionPanel title={window ? `Booked ${window}` : "Booked"}>
        <p>Tap Start job when you arrive. Take before photos first.</p>
        <StartJobButton jobId={jobId} />
      </ActionPanel>
    );
  if (status === "in_progress")
    return <ActionPanel title="Finish up"><p>Add after photos under Your job, then mark it done. Flag a problem if you can&apos;t finish.</p></ActionPanel>;
  if (status === "done") return <StatusNote title="Done. Seb is checking it." />;
  if (status === "invoiced") return <StatusNote title="Invoiced. Waiting on the customer to pay." />;
  if (status === "paid") return <StatusNote title="Paid. Thanks for a great job." />;
  if (status === "closed")
    return <StatusNote title={cancelled ? "This job was cancelled." : offerStatus === "declined" ? "You passed on this one." : "This one went to another trade. Thanks for quoting."} />;
  return null;
}
