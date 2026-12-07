import { Welcome } from "@/components/welcome";
import { TradeJobCard } from "@/components/trade-job-card";
import { requireTrade } from "@/lib/auth";
import { bucket, categoryLabels, tradeJobs } from "@/lib/queries/trade";

export const metadata = { title: "Jobs" };

export default async function TradeHome() {
  const session = await requireTrade();
  const [jobs, labels] = await Promise.all([tradeJobs(), categoryLabels()]);
  const { newOffers, quoted, mine } = bucket(jobs);

  const summary = [
    newOffers.length ? `${newOffers.length} new job${newOffers.length === 1 ? "" : "s"} to quote` : null,
    mine.filter((j) => j.trade_status === "accepted").length ? "a booking time to pick" : null,
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-2xl">
      <Welcome name={session.profile.full_name}>
        {summary.length ? `You've got ${summary.join(" and ")}.` : "You're all caught up."}
      </Welcome>

      <Section title="New jobs to quote" empty="No new jobs right now. We'll email you when one comes in.">
        {newOffers.map((j) => (
          <TradeJobCard key={j.id} job={j} category={labels.get(j.category ?? "")} highlight />
        ))}
      </Section>

      <Section title="Your jobs" empty="Nothing booked yet.">
        {mine.map((j) => (
          <TradeJobCard key={j.id} job={j} category={labels.get(j.category ?? "")} highlight={j.trade_status === "accepted"} />
        ))}
      </Section>

      {quoted.length ? (
        <Section title="Quoted, waiting on Seb">
          {quoted.map((j) => (
            <TradeJobCard key={j.id} job={j} category={labels.get(j.category ?? "")} />
          ))}
        </Section>
      ) : null}
    </div>
  );
}

function Section({ title, empty, children }: { title: string; empty?: string; children: React.ReactNode[] }) {
  return (
    <section className="mb-7">
      <h2 className="mb-1 flex items-baseline gap-2 text-[17px] font-semibold">
        {title}
        {children.length ? <span className="text-sm font-normal text-charcoal">{children.length}</span> : null}
      </h2>
      {children.length ? <ul className="divide-y">{children}</ul> : <p className="py-2 text-sm text-charcoal">{empty}</p>}
    </section>
  );
}
