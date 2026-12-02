import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/auth";
import { dateOnly, jobRef, money } from "@/lib/format";
import { cn } from "@/lib/utils";
import { xeroConfigured, xeroStatus } from "@/lib/xero";
import { Button } from "@/components/ui/button";
import { XeroCheckButton } from "./xero-check";

export const metadata = { title: "Money" };

export default async function MoneyPage({ searchParams }: { searchParams: Promise<{ xero?: string }> }) {
  await requireOwner();
  const { xero: xeroResult } = await searchParams;
  const xero = xeroConfigured() ? await xeroStatus() : null;
  const provider = process.env.INVOICE_PROVIDER === "xero" ? "xero" : "manual";
  const supabase = await createClient();
  const [{ data: jobs }, { data: commissions }, { data: invoices }] = await Promise.all([
    supabase
      .from("jobs")
      .select("id, status, category, trade_quote_cents, financials:job_financials ( customer_price_cents, commission_pct ), category_row:trade_categories ( label )")
      .neq("status", "cancelled"),
    supabase.from("commissions").select("kind, amount_cents, status, trade:trades ( business_name )"),
    supabase
      .from("invoices")
      .select("id, amount_cents, status, provider, sent_at, paid_at, created_at, job:jobs ( id, ref, address, customer:customers ( name ) )")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const sum = (xs: (number | null | undefined)[]) => xs.reduce<number>((a, b) => a + (b ?? 0), 0);
  const priceOf = (statuses: string[]) =>
    sum((jobs ?? []).filter((j) => statuses.includes(j.status)).map((j) => j.financials?.customer_price_cents));

  const booked = priceOf(["accepted", "scheduled", "in_progress", "done"]);
  const outstanding = sum((invoices ?? []).filter((i) => i.status !== "paid" && i.status !== "void").map((i) => i.amount_cents));
  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const paidThisMonth = sum((invoices ?? []).filter((i) => i.paid_at && i.paid_at >= startOfMonth).map((i) => i.amount_cents));
  const referral = (commissions ?? []).filter((c) => c.kind === "referral");
  const earned = sum(referral.filter((c) => c.status !== "void").map((c) => c.amount_cents));
  const earnedDue = sum(referral.filter((c) => c.status === "due" || c.status === "settled").map((c) => c.amount_cents));
  // Profit by service: invoiced + paid jobs grouped by trade.
  const byService = new Map<string, { label: string; jobs: number; revenue: number; commission: number }>();
  for (const j of (jobs ?? []).filter((x) => x.status === "invoiced" || x.status === "paid")) {
    const key = j.category ?? "none";
    const row = byService.get(key) ?? { label: j.category_row?.label ?? "No category", jobs: 0, revenue: 0, commission: 0 };
    const price = j.financials?.customer_price_cents ?? 0;
    row.jobs += 1;
    row.revenue += price;
    row.commission += Math.round((price * Number(j.financials?.commission_pct ?? 10)) / 100);
    byService.set(key, row);
  }
  const services = [...byService.values()].sort((a, b) => b.commission - a.commission);
  const owed = (commissions ?? []).filter((c) => c.kind === "upsell_share" && c.status !== "settled" && c.status !== "void");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl">Money</h1>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Booked work (customer price)" value={money(booked)} />
        <Tile label="Invoiced, not paid" value={money(outstanding)} tone={outstanding ? "warn" : undefined} />
        <Tile label="Paid this month" value={money(paidThisMonth)} />
        <Tile label="Your commission" value={money(earned)} sub={`${money(earnedDue)} from paid jobs`} tone="brand" />
      </dl>

      {owed.length ? (
        <section className="rounded-lg border p-4">
          <h2 className="mb-2 text-base">Upsell shares you owe</h2>
          <ul className="space-y-1 text-sm">
            {owed.map((c, i) => (
              <li key={i} className="flex justify-between">
                <span>
                  {c.trade?.business_name} <span className="text-muted-foreground">({c.status === "due" ? "customer paid" : "waiting on payment"})</span>
                </span>
                <strong>{money(c.amount_cents)}</strong>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-lg border">
        <h2 className="border-b p-4 text-base">Invoices</h2>
        {invoices?.length ? (
          <ul className="divide-y">
            {invoices.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                <div>
                  <Link href={`/owner/jobs/${inv.job?.id}`} className="font-semibold hover:text-brand">
                    {jobRef(inv.job?.ref)} · {inv.job?.customer?.name ?? inv.job?.address}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {inv.paid_at ? `Paid ${dateOnly(inv.paid_at)}` : inv.sent_at ? `Sent ${dateOnly(inv.sent_at)}` : inv.provider === "manual" ? "Raise this one in Xero" : "Draft"}
                  </p>
                </div>
                <span className={cn("font-bold", inv.status === "paid" && "text-brand")}>{money(inv.amount_cents)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">Invoices appear here once you approve finished jobs.</p>
        )}
      </section>
      <section className="rounded-lg border">
        <h2 className="border-b p-4 text-base">Earnings by service</h2>
        {services.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="p-3 font-semibold">Service</th>
                  <th className="p-3 text-right font-semibold">Jobs</th>
                  <th className="p-3 text-right font-semibold">Work sold</th>
                  <th className="p-3 text-right font-semibold">Your commission</th>
                  <th className="p-3 text-right font-semibold">Per job</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {services.map((r) => (
                  <tr key={r.label}>
                    <td className="p-3 font-semibold">{r.label}</td>
                    <td className="p-3 text-right">{r.jobs}</td>
                    <td className="p-3 text-right">{money(r.revenue)}</td>
                    <td className="p-3 text-right font-bold text-brand">{money(r.commission)}</td>
                    <td className="p-3 text-right">{money(Math.round(r.commission / r.jobs))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">Shows once jobs are invoiced. Use it to see which services earn the most.</p>
        )}
      </section>

      <section className="rounded-lg border p-4 text-sm">
        <h2 className="mb-1 text-base">Invoicing</h2>
        {xeroResult === "connected" ? <p className="mb-2 font-semibold text-brand">Xero connected.</p> : null}
        {xeroResult === "error" ? <p className="mb-2 font-semibold text-danger">Xero didn&apos;t connect. Try again.</p> : null}
        {provider === "manual" ? (
          <p>Invoices are recorded here and raised by you in Xero. Approving a job creates the record.</p>
        ) : (
          <p>Approving a job creates the invoice in Xero and emails it to the customer. Jobs are marked paid automatically when Xero records the payment.</p>
        )}
        {xero ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span>{xero.connected ? "Xero is connected." : "Xero isn't connected yet."}</span>
            <Button asChild variant="outline" size="sm">
              <a href="/api/xero/connect">{xero.connected ? "Reconnect Xero" : "Connect Xero"}</a>
            </Button>
            {xero.connected && provider === "xero" ? <XeroCheckButton /> : null}
          </div>
        ) : null}
      </section>

    </div>
  );
}

function Tile({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "brand" | "warn" }) {
  return (
    <div className={cn("rounded-lg border p-4", tone === "brand" && "border-brand bg-brand text-primary-foreground", tone === "warn" && "border-warning/50")}>
      <dt className={cn("text-xs", tone === "brand" ? "text-primary-foreground/80" : "text-muted-foreground")}>{label}</dt>
      <dd className="font-heading text-2xl font-bold">{value}</dd>
      {sub ? <p className={cn("text-xs", tone === "brand" ? "text-primary-foreground/80" : "text-muted-foreground")}>{sub}</p> : null}
    </div>
  );
}
