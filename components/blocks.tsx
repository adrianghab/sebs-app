import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Layout blocks from DESIGN.md: group with space and type, not boxes.
 * One ActionPanel per screen is the only filled-colour block.
 */

/** A titled section. Sections are separated by a hairline, not wrapped in cards. */
export function Section({
  title,
  action,
  children,
  className,
}: {
  title: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border-t pt-5", className)}>
      <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold leading-6">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** The single solid brand block: what to do next, with its button(s). */
export function ActionPanel({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <section className="on-brand rounded-xl bg-brand p-4 text-surface md:p-5">
      <h2 className="text-lg font-semibold leading-6">{title}</h2>
      {children ? <div className="mt-3 space-y-3 text-[15px] text-surface/90">{children}</div> : null}
    </section>
  );
}

/** Quiet status line when nothing is waiting on the viewer. */
export function StatusNote({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <section className="rounded-xl bg-muted px-4 py-3">
      <p className="font-semibold">{title}</p>
      {children ? <div className="text-sm text-charcoal">{children}</div> : null}
    </section>
  );
}

/** Small fact badge. Neutral by default so status colours keep their meaning. */
export function Tag({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "brand" | "warning" | "danger";
  className?: string;
}) {
  const tones = {
    neutral: "bg-muted text-charcoal",
    brand: "bg-brand/10 text-brand",
    warning: "bg-warning/15 text-ink",
    danger: "bg-danger/12 text-danger",
  } as const;
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold leading-4", tones[tone], className)}>
      {children}
    </span>
  );
}

/** Plain list with hairlines between rows. Use for jobs, quotes, notes. */
export function Rows({ children, className }: { children: React.ReactNode; className?: string }) {
  return <ul className={cn("divide-y border-y", className)}>{children}</ul>;
}

/** Where a job is in its real sequence. Only for real sequences (DESIGN.md). */
export function StepTrack({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-start gap-1" aria-label="Job progress">
      {steps.map((label, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <li key={label} className="flex min-w-0 flex-1 flex-col gap-1.5" aria-current={now ? "step" : undefined}>
            <span className={cn("h-1.5 rounded-full", done ? "bg-brand" : now ? "bg-brand-bright" : "bg-muted")} />
            <span className={cn("flex items-center gap-0.5 truncate text-[11px] leading-4", now ? "font-semibold text-ink" : "text-charcoal")}>
              {done ? <Check className="size-3 shrink-0 text-brand" aria-hidden /> : null}
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
