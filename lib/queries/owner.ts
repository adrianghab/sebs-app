import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function openProblemCount(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("job_notes")
    .select("id", { count: "exact", head: true })
    .is("resolved_at", null)
    .in("kind", ["cant_complete", "return_visit"]);
  const soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const { count: insurance } = await supabase
    .from("trades")
    .select("id", { count: "exact", head: true })
    .eq("active", true)
    .or(`insurance_expiry.is.null,insurance_expiry.lt.${soon}`);
  const { count: lowRatings } = await supabase
    .from("job_reviews")
    .select("id", { count: "exact", head: true })
    .lte("rating", 4)
    .is("followed_up_at", null);
  return (count ?? 0) + (insurance ?? 0) + (lowRatings ?? 0);
}

/** Active trades whose insurance is missing, expired, or expires within 30 days. */
export async function insuranceAlerts() {
  const supabase = await createClient();
  const soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const { data } = await supabase
    .from("trades")
    .select("id, business_name, insurance_expiry, phone")
    .eq("active", true)
    .or(`insurance_expiry.is.null,insurance_expiry.lt.${soon}`)
    .order("insurance_expiry", { nullsFirst: true });
  return data ?? [];
}

const BOARD_SELECT = `
  id, ref, status, address, suburb, description, category, source, created_at,
  scheduled_start, scheduled_end, trade_quote_cents, attention_reason, offered_at,
  customer:customers ( name, type, agency_name ),
  trade:trades!jobs_assigned_trade_id_fkey ( business_name ),
  financials:job_financials ( customer_price_cents, commission_pct ),
  offers:job_offers ( status ),
  notes:job_notes!job_notes_job_id_fkey ( kind, resolved_at )
`;

export async function boardJobs() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .select(BOARD_SELECT)
    .neq("status", "cancelled")
    .order("updated_at", { ascending: false })
    .limit(300);
  if (error) throw error;
  return data;
}
export type BoardJob = Awaited<ReturnType<typeof boardJobs>>[number];

export async function categories() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("trade_categories")
    .select("slug, label, active")
    .order("sort_order");
  return data ?? [];
}

export async function jobDetail(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .select(
      `*,
       customer:customers ( * ),
       trade:trades!jobs_assigned_trade_id_fkey ( id, business_name, phone ),
       finder:trades!jobs_found_by_trade_id_fkey ( business_name ),
       parent:jobs!parent_job_id ( id, ref ),
       financials:job_financials ( * ),
       offers:job_offers ( *, trade:trades ( business_name, phone, licence_no, insurance_expiry ) ),
       times:time_options ( * ),
       photos:job_photos ( * ),
       notes:job_notes!job_notes_job_id_fkey ( *, author:profiles!job_notes_author_id_fkey ( full_name ) ),
       invoice:invoices ( * ),
       inbound:inbound_emails!jobs_inbound_email_id_fkey ( from_address, subject, received_at, raw ),
       commissions ( * ),
       review:job_reviews ( * )`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}
export type JobDetail = NonNullable<Awaited<ReturnType<typeof jobDetail>>>;
