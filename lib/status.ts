import type { Database } from "@/lib/database.types";

export type JobStatus = Database["public"]["Enums"]["job_status"];

export const STATUS_LABEL: Record<JobStatus, string> = {
  new: "New lead",
  offered: "Offered",
  quoted: "Quoted",
  accepted: "Winner picked",
  scheduled: "Booked",
  in_progress: "In progress",
  done: "Ready to check",
  invoiced: "Invoiced",
  paid: "Paid",
  cancelled: "Cancelled",
};

/** Seb's board columns (his words), plus Awaiting payment. */
export const BOARD_COLUMNS = [
  { id: "lead", name: "Lead incoming", statuses: ["new", "offered", "quoted"] },
  { id: "accepted", name: "Job accepted", statuses: ["accepted", "scheduled"] },
  { id: "progress", name: "In progress", statuses: ["in_progress", "done"] },
  { id: "awaiting", name: "Awaiting payment", statuses: ["invoiced"] },
  { id: "paid", name: "Paid", statuses: ["paid"] },
] as const satisfies ReadonlyArray<{ id: string; name: string; statuses: readonly JobStatus[] }>;

export type BoardColumnId = (typeof BOARD_COLUMNS)[number]["id"];

export function columnFor(status: JobStatus): BoardColumnId | null {
  const col = BOARD_COLUMNS.find((c) => (c.statuses as readonly JobStatus[]).includes(status));
  return col ? col.id : null;
}

/** Badge colour classes per status: tinted, brand tokens only (DESIGN.md). */
export function statusTone(status: JobStatus): string {
  switch (status) {
    case "new":
      return "bg-brand-light/25 text-ink";
    case "offered":
    case "quoted":
      return "bg-accent text-accent-foreground";
    case "accepted":
    case "scheduled":
      return "bg-brand/10 text-brand";
    case "in_progress":
      return "bg-brand-bright/20 text-brand";
    case "done":
      return "bg-warning/15 text-ink";
    case "invoiced":
      return "bg-muted text-charcoal";
    case "paid":
      return "bg-brand-bright text-ink";
    case "cancelled":
      return "bg-muted text-charcoal line-through";
  }
}

/** The job's real sequence, for the step track on job pages. */
export const JOB_STEPS = ["Lead", "Quotes", "Winner", "Booked", "On site", "Check", "Paid"];

export function jobStepIndex(status: JobStatus): number {
  const index: Record<JobStatus, number> = {
    new: 0,
    offered: 1,
    quoted: 1,
    accepted: 2,
    scheduled: 3,
    in_progress: 4,
    done: 5,
    invoiced: 6,
    paid: 7,
    cancelled: -1,
  };
  return index[status];
}

/** What the owner needs to do next, or null if it's with someone else. */
export function ownerNextStep(status: JobStatus): string | null {
  switch (status) {
    case "new":
      return "Check details and offer to trades";
    case "quoted":
      return "Compare quotes and pick a winner";
    case "done":
      return "Check photos and approve";
    case "invoiced":
      return "Mark paid when the money lands";
    default:
      return null;
  }
}
