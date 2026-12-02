/** Plain-English status for agents (they don't see quotes or trade internals). */
export const AGENT_STATUS: Record<string, string> = {
  new: "Received, Seb is reviewing",
  offered: "Getting quotes",
  quoted: "Getting quotes",
  accepted: "Trade booked, picking a time",
  scheduled: "Booked",
  in_progress: "Work underway",
  done: "Finished, final check",
  invoiced: "Invoiced",
  paid: "Paid",
  cancelled: "Cancelled",
};
