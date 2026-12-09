import { Tag } from "@/components/blocks";
import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/auth";
import { categories } from "@/lib/queries/owner";
import { dateOnly } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AddAgentDialog, AddCategoryForm, AgentActiveToggle, ResendLoginButton, TradeDialog } from "./trades-client";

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
    .select("id, active, profile_id, profile:profiles ( full_name, email ), customer:customers ( agency_name )")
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

      <ul className="divide-y border-y">
        {(trades ?? []).map((t) => {
          const s = stats.get(t.id) ?? { won: 0, quoted: 0 };
          const expiry = t.insurance_expiry;
          return (
            <li key={t.id} className={cn("py-4", !t.active && "opacity-60")}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold leading-[22px]">
                    {t.business_name} {!t.active ? <span className="text-sm font-normal text-charcoal">(paused)</span> : null}
                  </p>
                  <p className="text-sm text-charcoal">{t.profile?.full_name}</p>
                  <p className="text-sm text-charcoal">
                    {t.phone ? <a href={`tel:${t.phone}`} className="text-brand">{t.phone}</a> : null}
                    {t.phone && t.profile?.email ? ", " : null}
                    {t.profile?.email}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-1">
                    {t.categories.map((c) => (
                      <Tag key={c}>{label.get(c) ?? c}</Tag>
                    ))}
                  </p>
                  <p className="mt-1 text-sm text-charcoal">{t.licence_no ? `Licence ${t.licence_no}` : "No licence on file"}</p>
                  <p className={cn("text-sm", !expiry || expiry < today ? "font-semibold text-danger" : expiry < soon ? "font-semibold text-warning" : "text-charcoal")}>
                    {expiry ? `${expiry < today ? "Insurance expired" : "Insured to"} ${dateOnly(expiry)}` : "No insurance on file"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm tabular-nums text-charcoal">
                    {s.won} won of {s.quoted} quoted
                  </span>
                  <ResendLoginButton profileId={t.profile_id} name={t.profile?.full_name ?? t.business_name} />
                  <TradeDialog categories={activeCats} trade={t} />
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <section className="border-t pt-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold">Real estate agents</h2>
          <AddAgentDialog />
        </div>
        {agents?.length ? (
          <ul className="divide-y">
            {agents.map((a) => (
              <li key={a.id} className={cn("flex flex-wrap items-center justify-between gap-2 py-3", !a.active && "opacity-60")}>
                <span>
                  <span className="block font-semibold">{a.profile?.full_name}</span>
                  <span className="text-sm text-charcoal">{[a.customer?.agency_name, a.profile?.email].filter(Boolean).join(", ")}</span>
                </span>
                <div className="flex items-center gap-1">
                  <ResendLoginButton profileId={a.profile_id} name={a.profile?.full_name ?? "them"} />
                  <AgentActiveToggle id={a.id} active={a.active} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Agents can send jobs in and track them. Add one to try it.</p>
        )}
      </section>

      <section className="border-t pt-5">
        <h2 className="mb-2 text-[17px] font-semibold">Trade types</h2>
        <p className="mb-3 flex flex-wrap gap-1">
          {activeCats.map((c) => (
            <Tag key={c.slug}>{c.label}</Tag>
          ))}
        </p>
        <AddCategoryForm />
      </section>
    </div>
  );
}
