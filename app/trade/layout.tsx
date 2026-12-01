import { AppShell } from "@/components/app-shell";
import type { NavItem } from "@/components/nav-links";
import { requireTrade } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function TradeLayout({ children }: { children: React.ReactNode }) {
  await requireTrade();
  const supabase = await createClient();
  const { count } = await supabase
    .from("trade_job_view")
    .select("id", { count: "exact", head: true })
    .eq("trade_status", "open")
    .eq("offer_status", "offered");
  const nav: NavItem[] = [
    { href: "/trade", label: "Jobs", icon: "jobs", exact: true, badge: count ?? 0 },
    { href: "/trade/history", label: "History", icon: "offers" },
  ];
  return (
    <AppShell nav={nav} home="/trade">
      {children}
    </AppShell>
  );
}
