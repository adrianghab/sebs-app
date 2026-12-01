import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

export type TradeJob = Database["public"]["Views"]["trade_job_view"]["Row"];

export async function tradeJobs(): Promise<TradeJob[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("trade_job_view").select("*").order("updated_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function tradeJob(id: string): Promise<TradeJob | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("trade_job_view").select("*").eq("id", id).maybeSingle();
  return data;
}

export async function categoryLabels(): Promise<Map<string, string>> {
  const supabase = await createClient();
  const { data } = await supabase.from("trade_categories").select("slug, label");
  return new Map((data ?? []).map((c) => [c.slug, c.label]));
}

/** Buckets for the trade home screen. */
export function bucket(jobs: TradeJob[]) {
  const live = ["accepted", "scheduled", "in_progress", "done"];
  return {
    newOffers: jobs.filter((j) => j.trade_status === "open" && j.offer_status === "offered"),
    quoted: jobs.filter((j) => j.trade_status === "open" && j.offer_status === "accepted"),
    mine: jobs
      .filter((j) => j.is_mine && live.includes(j.trade_status ?? ""))
      .sort((a, b) => (a.scheduled_start ?? "9999").localeCompare(b.scheduled_start ?? "9999")),
    history: jobs.filter((j) => (j.is_mine && ["invoiced", "paid"].includes(j.trade_status ?? "")) || j.trade_status === "closed"),
  };
}
