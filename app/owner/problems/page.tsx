import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/auth";
import { ago, jobRef } from "@/lib/format";
import { ResolveProblemButton } from "../jobs/[id]/job-client";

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
  const empty = !notes?.length && !flagged?.length;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl">Problems</h1>
      {empty ? <p className="text-sm text-muted-foreground">No open problems. Nice.</p> : null}
      <ul className="space-y-2">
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
