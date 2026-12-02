import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/auth";
import { ago, dateOnly, jobRef } from "@/lib/format";
import { insuranceAlerts } from "@/lib/queries/owner";
import { FollowUpReviewButton, ResolveProblemButton } from "../jobs/[id]/job-client";

export const metadata = { title: "Problems" };

export default async function ProblemsPage() {
  await requireOwner();
  const supabase = await createClient();
  const [{ data: notes }, { data: flagged }] = await Promise.all([
    supabase
      .from("job_notes")
      .select("id, kind, body, created_at, job:jobs!job_notes_job_id_fkey ( id, ref, address, suburb ), author:profiles!job_notes_author_id_fkey ( full_name )")
      .is("resolved_at", null)
      .in("kind", ["cant_complete", "return_visit"])
      .order("created_at"),
    supabase.from("jobs").select("id, ref, address, suburb, attention_reason, attention_at").not("attention_reason", "is", null).order("attention_at"),
  ]);
  const insurance = await insuranceAlerts();
  const { data: ratings } = await supabase
    .from("job_reviews")
    .select("id, rating, comment, created_at, job:jobs ( id, ref, address, suburb, customer:customers ( name, phone ) )")
    .lte("rating", 4)
    .is("followed_up_at", null)
    .order("created_at");
  const today = new Date().toISOString().slice(0, 10);
  const empty = !notes?.length && !flagged?.length && !insurance.length && !ratings?.length;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl">Problems</h1>
      {empty ? <p className="text-sm text-muted-foreground">No open problems. Nice.</p> : null}
      <ul className="space-y-2">
        {ratings?.map((r) => (
          <li key={r.id} className="space-y-2 rounded-lg border border-warning/40 bg-warning/5 p-4">
            <Link href={`/owner/jobs/${r.job?.id}`} className="font-heading font-bold hover:text-brand">
              {jobRef(r.job?.ref)} · {r.job?.customer?.name} rated {r.rating}/5
            </Link>
            {r.comment ? <p className="text-sm">“{r.comment}”</p> : null}
            <p className="text-xs text-muted-foreground">
              {ago(r.created_at)}
              {r.job?.customer?.phone ? ` · ${r.job.customer.phone}` : ""}
            </p>
            {r.job ? <FollowUpReviewButton reviewId={r.id} jobId={r.job.id} /> : null}
          </li>
        ))}
        {insurance.map((t) => (
          <li key={t.id} className="rounded-lg border border-warning/40 bg-warning/5 p-4">
            <Link href="/owner/trades" className="font-heading font-bold hover:text-brand">
              {t.business_name}
            </Link>
            <p className="text-sm">
              {!t.insurance_expiry
                ? "No insurance on file."
                : t.insurance_expiry < today
                  ? `Insurance expired ${dateOnly(t.insurance_expiry)}.`
                  : `Insurance expires ${dateOnly(t.insurance_expiry)}.`}{" "}
              Get a new certificate before sending them more work.
            </p>
            {t.phone ? (
              <a href={`tel:${t.phone}`} className="text-sm font-semibold text-brand">
                Call {t.phone}
              </a>
            ) : null}
          </li>
        ))}
        {flagged?.map((j) => (
          <li key={j.id} className="rounded-lg border border-warning/40 bg-warning/5 p-4">
            <Link href={`/owner/jobs/${j.id}`} className="font-heading font-bold hover:text-brand">
              {jobRef(j.ref)} · {j.suburb ?? j.address}
            </Link>
            <p className="flex items-center gap-1 text-sm">
              <TriangleAlert className="size-4 text-warning" /> {j.attention_reason}
            </p>
            <p className="text-xs text-muted-foreground">Flagged {ago(j.attention_at)}</p>
          </li>
        ))}
        {notes?.map((n) => (
          <li key={n.id} className="space-y-2 rounded-lg border p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Link href={`/owner/jobs/${n.job?.id}`} className="font-heading font-bold hover:text-brand">
                {jobRef(n.job?.ref)} · {n.job?.suburb ?? n.job?.address}
              </Link>
              <span className="text-xs text-muted-foreground">
                {n.author?.full_name} · {ago(n.created_at)}
              </span>
            </div>
            <p className="text-sm">
              <span className="font-semibold">{n.kind === "cant_complete" ? "Can't complete" : "Needs a return visit"}:</span> {n.body}
            </p>
            {n.job ? <ResolveProblemButton noteId={n.id} jobId={n.job.id} /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
