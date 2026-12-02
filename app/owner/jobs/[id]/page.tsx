import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, MapPin, Phone, TriangleAlert } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { PhotoGrid } from "@/components/photo-grid";
import { categories, jobDetail, type JobDetail } from "@/lib/queries/owner";
import { createClient } from "@/lib/supabase/server";
import { signPhotos } from "@/lib/photos";
import { customerLinkUrl } from "@/lib/customer-link";
import { ago, dateOnly, dateTime, jobRef, money, timeWindow } from "@/lib/format";
import { ownerNextStep } from "@/lib/status";
import { cn } from "@/lib/utils";
import {
  ApproveButton,
  BookingLink,
  CancelJobButton,
  EditCustomerButton,
  EditJobButton,
  LeadPhotos,
  MarkPaidButton,
  MoneyEditor,
  OfferButton,
  PickWinnerButton,
  ReassignButton,
  ResolveProblemButton,
  UpsellButton,
} from "./job-client";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const job = await jobDetail((await params).id);
  return { title: job ? jobRef(job.ref) : "Job" };
}

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [job, cats] = await Promise.all([jobDetail(id), categories()]);
  if (!job) notFound();
  const catLabel = new Map(cats.map((c) => [c.slug, c.label]));
  const activeCats = cats.filter((c) => c.active);
  const photos = await signPhotos(job.photos);
  const supabase = await createClient();
  const { data: activeTrades } = job.category
    ? await supabase.from("trades").select("id, business_name").eq("active", true).contains("categories", [job.category]).order("business_name")
    : { data: [] };
  const next = ownerNextStep(job.status);
  const fin = job.financials;
  const commissionPct = Number(fin?.commission_pct ?? 10);
  // Self-referencing embed: typed as an array, returned as an object.
  const parent = (Array.isArray(job.parent) ? job.parent[0] : job.parent) as { id: string; ref: number } | null;
  const openProblems = job.notes.filter((n) => !n.resolved_at && (n.kind === "cant_complete" || n.kind === "return_visit"));

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/owner" className="inline-flex items-center gap-1 text-sm font-semibold text-charcoal hover:text-brand">
        <ArrowLeft className="size-4" /> Board
      </Link>

      <header className="space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="font-semibold">{jobRef(job.ref)}</span>
          <StatusBadge status={job.status} />
          {job.source === "upsell" && parent ? (
            <Link href={`/owner/jobs/${parent.id}`} className="underline">
              Upsell from {jobRef(parent.ref)}
              {job.finder ? ` · found by ${job.finder.business_name}` : ""}
            </Link>
          ) : null}
          {job.source === "email" ? <span>From email</span> : null}
        </div>
        <h1 className="text-2xl">
          {catLabel.get(job.category ?? "") ?? "No category"} · {job.suburb ?? "No suburb"}
        </h1>
        <p className="flex items-center gap-1 text-sm text-charcoal">
          <MapPin className="size-4" /> {job.address}
        </p>
      </header>

      {job.attention_reason || openProblems.length ? (
        <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
          <div>
            {job.attention_reason ? <p className="font-semibold">{job.attention_reason}</p> : null}
            {openProblems.map((n) => (
              <p key={n.id}>
                <span className="font-semibold">{n.kind === "cant_complete" ? "Can't complete" : "Needs return visit"}:</span> {n.body}
              </p>
            ))}
          </div>
        </div>
      ) : null}

      <NextStep job={job} next={next} commissionPct={commissionPct} />

      <Card title="Details" action={<EditJobButton job={job} categories={activeCats} />}>
        <p className="whitespace-pre-wrap text-sm">{job.description}</p>
        {job.customer ? (
          <div className="mt-4 grid gap-1 rounded-md bg-secondary p-3 text-sm">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">
              {job.customer.name}
              {job.customer.agency_name ? ` · ${job.customer.agency_name}` : ""}
              </p>
              <EditCustomerButton jobId={job.id} customer={job.customer} />
            </div>
            {job.customer.phone ? (
              <a href={`tel:${job.customer.phone}`} className="flex items-center gap-1.5 text-brand">
                <Phone className="size-4" /> {job.customer.phone}
              </a>
            ) : null}
            {job.customer.email ? (
              <a href={`mailto:${job.customer.email}`} className="flex items-center gap-1.5 text-brand">
                <Mail className="size-4" /> {job.customer.email}
              </a>
            ) : (
              <p className="text-xs text-muted-foreground">No email. Booking links will need to be texted.</p>
            )}
          </div>
        ) : null}
      </Card>

      {job.inbound ? (
        <details className="rounded-lg border bg-card p-4 text-sm">
          <summary className="cursor-pointer font-heading font-bold">Original email</summary>
          <p className="mt-2 text-xs text-muted-foreground">
            From {job.inbound.from_address} · {dateTime(job.inbound.received_at)}
          </p>
          <p className="font-semibold">{job.inbound.subject}</p>
          <p className="mt-2 whitespace-pre-wrap text-charcoal">{String((job.inbound.raw as { text?: string } | null)?.text ?? "").slice(0, 4000)}</p>
        </details>
      ) : null}

      <Card title="Photos" action={["new", "offered", "quoted"].includes(job.status) ? <LeadPhotos jobId={job.id} /> : null}>
        <PhotoGrid photos={photos} empty="No photos yet. Two or three help trades quote properly." />
      </Card>

      {job.offers.length ? (
        <Card title={`Quotes (${job.offers.filter((o) => o.status === "accepted" || o.status === "won").length} of ${job.offers.length})`}>
          <ul className="divide-y">
            {job.offers
              .slice()
              .sort((a, b) => (a.quote_cents ?? Infinity) - (b.quote_cents ?? Infinity))
              .map((o) => (
                <li key={o.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-semibold">{o.trade?.business_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {o.status === "offered" ? `Offered ${ago(o.offered_at)}, no reply yet` : null}
                      {o.status === "declined" ? "Declined" : null}
                      {o.status === "lost" ? "Not picked" : null}
                      {o.status === "won" ? "Picked" : null}
                      {o.status === "accepted" ? `Quoted ${ago(o.responded_at)}` : null}
                      {o.trade?.insurance_expiry ? ` · Insurance to ${dateOnly(o.trade.insurance_expiry)}` : " · No insurance on file"}
                    </p>
                    {o.quote_note ? <p className="text-sm text-charcoal">“{o.quote_note}”</p> : null}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={cn("text-lg font-bold", o.status === "won" && "text-brand")}>{money(o.quote_cents)}</span>
                    {o.status === "accepted" && ["offered", "quoted"].includes(job.status) ? (
                      <PickWinnerButton
                        jobId={job.id}
                        offerId={o.id}
                        tradeName={o.trade?.business_name ?? "this trade"}
                        quoteCents={o.quote_cents ?? 0}
                        commissionPct={commissionPct}
                      />
                    ) : null}
                  </div>
                </li>
              ))}
          </ul>
        </Card>
      ) : null}

      {["accepted", "scheduled", "in_progress", "done", "invoiced", "paid"].includes(job.status) ? (
        <Card title="Booking">
          {job.scheduled_start ? (
            <p className="text-sm">
              <span className="font-semibold">{timeWindow(job.scheduled_start, job.scheduled_end)}</span> with {job.trade?.business_name}
            </p>
          ) : (
            <div className="space-y-3 text-sm">
              {job.times.length ? (
                <div>
                  <p className="mb-1 font-semibold">
                    {job.times.some((t) => t.proposed_by === "trade") ? "Trade suggested other times:" : "Customer offered:"}
                  </p>
                  <ul className="list-disc pl-5">
                    {job.times
                      .slice()
                      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
                      .map((t) => (
                        <li key={t.id}>
                          {timeWindow(t.starts_at, t.ends_at)} <span className="text-muted-foreground">({t.proposed_by})</span>
                        </li>
                      ))}
                  </ul>
                  <p className="mt-1 text-muted-foreground">Waiting for {job.times.some((t) => t.proposed_by === "trade") ? "the customer" : job.trade?.business_name} to pick one.</p>
                </div>
              ) : (
                <p>Waiting for the customer to offer times. Send them the booking link.</p>
              )}
              {job.status === "accepted" ? <BookingLink jobId={job.id} url={customerLinkUrl(job.id)} canEmail={!!job.customer?.email} /> : null}
            </div>
          )}
        </Card>
      ) : null}

      {job.notes.length ? (
        <Card title="Notes from site">
          <ul className="divide-y">
            {job.notes.map((n) => (
              <li key={n.id} className="space-y-2 py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-semibold text-ink">{n.author?.full_name ?? "Trade"}</span>
                  <span>{dateTime(n.created_at)}</span>
                  <NoteKind kind={n.kind} />
                  {n.resolved_at ? <span>Resolved</span> : null}
                </div>
                <p className="text-sm">{n.body}</p>
                {!n.resolved_at && (n.kind === "cant_complete" || n.kind === "return_visit") ? (
                  <ResolveProblemButton noteId={n.id} jobId={job.id} />
                ) : null}
                {n.kind === "upsell" && !n.upsell_job_id ? <UpsellButton noteId={n.id} body={n.body} categories={activeCats} /> : null}
                {n.upsell_job_id ? (
                  <Link href={`/owner/jobs/${n.upsell_job_id}`} className="text-sm font-semibold text-brand underline">
                    View the upsell job
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card title="Money">
        <dl className="mb-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <Stat label="Customer price" value={money(fin?.customer_price_cents)} />
          <Stat label="Trade quote" value={money(job.trade_quote_cents)} />
          <Stat
            label={`Your ${commissionPct}%`}
            value={fin?.customer_price_cents != null ? money(Math.round((fin.customer_price_cents * commissionPct) / 100)) : "—"}
            strong
          />
          <Stat label="Invoice" value={!job.invoice ? "Not yet" : job.invoice.status === "paid" ? "Paid" : job.invoice.status === "sent" ? "Sent" : job.invoice.provider === "manual" ? "Raise in Xero" : "Draft"} />
        </dl>
        {job.commissions.some((c) => c.kind === "upsell_share") ? (
          <p className="mb-3 text-sm">
            Upsell share owed to {job.finder?.business_name}:{" "}
            <strong>{money(job.commissions.find((c) => c.kind === "upsell_share")?.amount_cents)}</strong>
          </p>
        ) : null}
        <MoneyEditor
          jobId={job.id}
          priceCents={fin?.customer_price_cents ?? null}
          commissionPct={commissionPct}
          upsellSharePct={Number(fin?.upsell_share_pct ?? 10)}
          showUpsell={!!job.found_by_trade_id}
          locked={["invoiced", "paid", "cancelled"].includes(job.status)}
        />
      </Card>

      {job.review ? (
        <Card title="Customer rating">
          <p className="text-lg font-bold">{"★".repeat(job.review.rating)}{"☆".repeat(5 - job.review.rating)} <span className="text-sm font-normal text-muted-foreground">{job.review.rating}/5</span></p>
          {job.review.comment ? <p className="text-sm">“{job.review.comment}”</p> : null}
        </Card>
      ) : job.review_requested_at ? (
        <p className="text-sm text-muted-foreground">Rating requested {dateTime(job.review_requested_at)}.</p>
      ) : null}

      <Timeline job={job} />

      {!["invoiced", "paid", "cancelled"].includes(job.status) ? (
        <div className="flex flex-wrap justify-end gap-2">
          {["accepted", "scheduled", "in_progress"].includes(job.status) ? (
            <ReassignButton jobId={job.id} currentTradeId={job.assigned_trade_id} trades={activeTrades ?? []} />
          ) : null}
          <CancelJobButton jobId={job.id} />
        </div>
      ) : null}
    </div>
  );
}

function NextStep({ job, next, commissionPct }: { job: JobDetail; next: string | null; commissionPct: number }) {
  if (job.status === "cancelled") {
    return <Panel title="Cancelled">{job.cancel_reason ?? "No reason given."}</Panel>;
  }
  if (!next) {
    const waiting: Record<string, string> = {
      offered: "Waiting for trades to quote.",
      accepted: "Waiting for the customer to pick times.",
      scheduled: `Booked for ${timeWindow(job.scheduled_start, job.scheduled_end)}.`,
      in_progress: `${job.trade?.business_name ?? "The trade"} is on site.`,
      paid: "All done and paid.",
    };
    return <Panel title="Status">{waiting[job.status] ?? ""}</Panel>;
  }
  return (
    <section className="rounded-lg border-2 border-brand-bright bg-accent/60 p-4">
      <h2 className="mb-2 text-base">Your next step: {next}</h2>
      <div className="flex flex-wrap items-center gap-3">
        {job.status === "new" ? (
          <>
            <OfferButton jobId={job.id} disabled={!job.category} />
            <span className="text-sm text-muted-foreground">
              {job.photos.length ? `${job.photos.length} photo${job.photos.length === 1 ? "" : "s"} attached` : "Tip: add photos first"}
            </span>
          </>
        ) : null}
        {job.status === "quoted" ? <p className="text-sm">Pick a quote below. You&apos;ll set the customer price ({commissionPct}% is yours).</p> : null}
        {job.status === "done" ? (
          <>
            <ApproveButton jobId={job.id} />
            {job.financials?.customer_price_cents == null ? <span className="text-sm text-danger">Set the customer price first.</span> : null}
          </>
        ) : null}
        {job.status === "invoiced" ? <MarkPaidButton jobId={job.id} /> : null}
      </div>
    </section>
  );
}

function Timeline({ job }: { job: JobDetail }) {
  const steps = [
    ["Lead created", job.created_at],
    ["Offered to trades", job.offered_at],
    ["Winner picked", job.accepted_at],
    ["Booked", job.scheduled_at],
    ["Started", job.started_at],
    ["Marked done", job.done_at],
    ["Approved and invoiced", job.approved_at],
    ["Paid", job.paid_at],
  ].filter(([, at]) => at) as [string, string][];
  return (
    <Card title="History">
      <ol className="space-y-1 text-sm">
        {steps.map(([label, at]) => (
          <li key={label} className="flex justify-between gap-3">
            <span>{label}</span>
            <span className="text-muted-foreground">{dateTime(at)}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-secondary p-4 text-sm">
      <h2 className="mb-1 text-base">{title}</h2>
      {children}
    </section>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("font-semibold", strong && "text-brand")}>{value}</dd>
    </div>
  );
}

function NoteKind({ kind }: { kind: string }) {
  const map: Record<string, [string, string]> = {
    note: ["Note", "bg-secondary text-charcoal"],
    upsell: ["Possible upsell", "bg-brand-bright text-ink"],
    cant_complete: ["Can't complete", "bg-danger/15 text-ink"],
    return_visit: ["Return visit", "bg-warning/15 text-ink"],
  };
  const [label, tone] = map[kind] ?? [kind, ""];
  return <span className={cn("rounded-full px-2 py-0.5 font-semibold", tone)}>{label}</span>;
}
