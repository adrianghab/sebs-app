import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/auth";
import { categories } from "@/lib/queries/owner";
import { dateOnly } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AddAgentDialog, AddCategoryForm, AgentActiveToggle, TradeDialog } from "./trades-client";

export const metadata = { title: "Trades" };

export default async function TradesPage() {
  await requireOwner();
  const supabase = await createClient();
  const [{ data: trades }, cats, { data: offers }] = await Promise.all([
    supabase.from("trades").select("*, profile:profiles ( full_name, email )").order("business_name"),
    categories(),
    supabase.from("job_offers").select("trade_id, status"),
  ]);
  const { data: agents } = await supabase
    .from("agents")
    .select("id, active, profile:profiles ( full_name, email ), customer:customers ( agency_name )")
    .order("created_at");
  const label = new Map(cats.map((c) => [c.slug, c.label]));
  const stats = new Map<string, { won: number; quoted: number }>();
  for (const o of offers ?? []) {
    const s = stats.get(o.trade_id) ?? { won: 0, quoted: 0 };
    if (o.status === "won") s.won++;
    if (["won", "lost", "accepted"].includes(o.status)) s.quoted++;
    stats.set(o.trade_id, s);
  }
  const soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  const activeCats = cats.filter((c) => c.active);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl">Trades and agents</h1>
        <TradeDialog categories={activeCats} />
      </div>

      <ul className="space-y-2">
        {(trades ?? []).map((t) => {
          const s = stats.get(t.id) ?? { won: 0, quoted: 0 };
          const expiry = t.insurance_expiry;
          return (
            <li key={t.id} className={cn("rounded-lg border p-4", !t.active && "opacity-60")}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-heading font-bold">
                    {t.business_name} {!t.active ? <span className="text-xs font-normal">(paused)</span> : null}
                  </p>
                  <p className="text-sm text-charcoal">
                    {t.profile?.full_name} · {t.profile?.email}
                    {t.phone ? ` · ${t.phone}` : ""}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-1">
                    {t.categories.map((c) => (
                      <span key={c} className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
                        {label.get(c) ?? c}
                      </span>
                    ))}
                  </p>
                  <p className={cn("mt-1 text-xs", !expiry || expiry < today ? "text-danger" : expiry < soon ? "text-warning" : "text-muted-foreground")}>
                    {t.licence_no ? `Licence ${t.licence_no} · ` : "No licence on file · "}
                    {expiry ? `${expiry < today ? "Insurance expired" : "Insurance to"} ${dateOnly(expiry)}` : "No insurance on file"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">
                    {s.won} won / {s.quoted} quoted
                  </span>
                  <TradeDialog categories={activeCats} trade={t} />
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <section className="rounded-lg border p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-base">Real estate agents</h2>
          <AddAgentDialog />
        </div>
        {agents?.length ? (
          <ul className="divide-y">
            {agents.map((a) => (
              <li key={a.id} className={cn("flex flex-wrap items-center justify-between gap-2 py-2 text-sm", !a.active && "opacity-60")}>
                <span>
                  <span className="font-semibold">{a.profile?.full_name}</span> · {a.customer?.agency_name} · {a.profile?.email}
                </span>
                <AgentActiveToggle id={a.id} active={a.active} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Agents can send jobs in and track them. Add one to try it.</p>
        )}
      </section>

      <section className="rounded-lg border p-4">
        <h2 className="mb-2 text-base">Trade types</h2>
        <p className="mb-3 flex flex-wrap gap-1">
          {activeCats.map((c) => (
            <span key={c.slug} className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold">
              {c.label}
            </span>
          ))}
        </p>
        <AddCategoryForm />
      </section>
    </div>
  );
}
