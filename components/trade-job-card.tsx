import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { TradeJob } from "@/lib/queries/trade";
import { ago, money, timeWindow } from "@/lib/format";
import { cn } from "@/lib/utils";

const MINE_LABEL: Record<string, string> = {
  accepted: "Pick a time",
  scheduled: "Booked",
  in_progress: "In progress",
  done: "Done, with Seb",
  invoiced: "Invoiced",
  paid: "Paid",
};

export function TradeJobCard({ job, category, highlight }: { job: TradeJob; category?: string; highlight?: boolean }) {
  let status = "";
  if (job.is_mine) status = MINE_LABEL[job.trade_status ?? ""] ?? "";
  else if (job.trade_status === "open") status = job.offer_status === "accepted" ? `You quoted ${money(job.my_quote_cents)}` : "Needs your quote";
  else status = job.cancelled ? "Cancelled" : job.offer_status === "declined" ? "You passed" : "Went to another trade";

  return (
    <Link
      href={`/trade/jobs/${job.id}`}
      className={cn(
        "flex items-center gap-3 rounded-lg border bg-card p-4 transition-shadow hover:shadow-md",
        highlight && "border-l-4 border-l-brand-bright",
      )}
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="font-heading font-bold">
          {category ?? "Job"} · {job.suburb ?? job.address}
        </p>
        <p className="line-clamp-2 text-sm text-charcoal">{job.description}</p>
        <p className="text-sm font-semibold text-brand">{status}</p>
        {job.is_mine && job.scheduled_start ? (
          <p className="text-sm">{timeWindow(job.scheduled_start, job.scheduled_end)}</p>
        ) : !job.is_mine && job.trade_status === "open" ? (
          <p className="text-xs text-muted-foreground">Offered {ago(job.offered_at)}</p>
        ) : null}
      </div>
      <ChevronRight className="size-5 shrink-0 text-mist" />
    </Link>
  );
}
