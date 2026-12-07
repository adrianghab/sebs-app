import Link from "next/link";
import { Tag } from "@/components/blocks";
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
      {empty ? <p className="text-[15px] text-charcoal">No open problems.</p> : null}
      <ul className="divide-y border-y">
        {ratings?.map((r) => (
          <li key={r.id} className="space-y-2 py-4">
            <Link href={`/owner/jobs/${r.job?.id}`} className="block font-semibold leading-[22px] hover:text-brand">
              {r.job?.customer?.name} rated {r.rating}/5
            </Link>
            <div className="flex flex-wrap gap-1.5"><Tag tone="warning">Low rating</Tag><Tag>{jobRef(r.job?.ref)}</Tag></div>
            {r.comment ? <p className="text-sm">“{r.comment}”</p> : null}
            <p className="text-sm text-charcoal">
              {ago(r.created_at)}
              {r.job?.customer?.phone ? (
                <>
                  ,{" "}
                  <a href={`tel:${r.job.customer.phone}`} className="font-semibold text-brand">
                    call {r.job.customer.phone}
                  </a>
                </>
              ) : null}
            </p>
            {r.job ? <FollowUpReviewButton reviewId={r.id} jobId={r.job.id} /> : null}
          </li>
        ))}
        {insurance.map((t) => (
          <li key={t.id} className="space-y-1 py-4">
            <Link href="/owner/trades" className="block font-semibold leading-[22px] hover:text-brand">
              {t.business_name}
            </Link>
            <div><Tag tone="warning">Insurance</Tag></div>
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
          <li key={j.id} className="space-y-1 py-4">
            <Link href={`/owner/jobs/${j.id}`} className="block font-semibold leading-[22px] hover:text-brand">
              {j.address ?? j.suburb}
            </Link>
            <p className="flex items-center gap-1 text-sm">
              <TriangleAlert className="size-4 text-warning" /> {j.attention_reason}
            </p>
            <p className="text-sm text-charcoal">{jobRef(j.ref)}, flagged {ago(j.attention_at)}</p>
          </li>
        ))}
        {notes?.map((n) => (
          <li key={n.id} className="space-y-2 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Link href={`/owner/jobs/${n.job?.id}`} className="block font-semibold leading-[22px] hover:text-brand">
                {n.job?.address ?? n.job?.suburb}
              </Link>
              <span className="text-sm text-charcoal">
                {n.author?.full_name}, {ago(n.created_at)}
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
