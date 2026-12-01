import { cn } from "@/lib/utils";
import { STATUS_LABEL, statusTone, type JobStatus } from "@/lib/status";

export function StatusBadge({ status, className }: { status: JobStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        statusTone(status),
        className,
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
