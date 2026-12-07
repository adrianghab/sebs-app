import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Tag } from "@/components/blocks";
import type { TradeJob } from "@/lib/queries/trade";
import { ago, money, timeWindow } from "@/lib/format";
import { cn } from "@/lib/utils";

const MINE_LABEL: Record<string, string> = {
  accepted: "Pick a time",
  scheduled: "Booked",
  in_progress: "On site",
  done: "Done, Seb is checking",
  invoiced: "Invoiced",
  paid: "Paid",
};

/** A job as a plain row: address first, trade type as a badge (DESIGN.md). */
export function TradeJobCard({ job, category, highlight }: { job: TradeJob; category?: string; highlight?: boolean }) {
  let status = "";
  if (job.is_mine) status = MINE_LABEL[job.trade_status ?? ""] ?? "";
  else if (job.trade_status === "open") status = job.offer_status === "accepted" ? `You quoted ${money(job.my_quote_cents)}` : "Needs your quote";
  else status = job.cancelled ? "Cancelled" : job.offer_status === "declined" ? "You passed" : "Went to another trade";

  return (
    <li>
      <Link href={`/trade/jobs/${job.id}`} className="flex items-center gap-3 py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold leading-[22px]">{job.address ?? job.suburb}</p>
          <p className="truncate text-sm text-charcoal">{job.suburb}</p>
          <p className="mt-1 line-clamp-2 text-sm text-charcoal">{job.description}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {category ? <Tag>{category}</Tag> : null}
            <span className={cn("text-sm font-semibold", highlight ? "text-brand" : "text-charcoal")}>{status}</span>
          </div>
          {job.is_mine && job.scheduled_start ? (
            <p className="mt-1 text-sm">{timeWindow(job.scheduled_start, job.scheduled_end)}</p>
          ) : !job.is_mine && job.trade_status === "open" ? (
            <p className="mt-1 text-xs text-charcoal">Offered {ago(job.offered_at)}</p>
          ) : null}
        </div>
        <ChevronRight className="size-5 shrink-0 text-mist" aria-hidden />
      </Link>
    </li>
  );
}
