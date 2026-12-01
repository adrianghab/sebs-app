import { TradeJobCard } from "@/components/trade-job-card";
import { requireTrade } from "@/lib/auth";
import { bucket, categoryLabels, tradeJobs } from "@/lib/queries/trade";

export const metadata = { title: "History" };

export default async function TradeHistory() {
  await requireTrade();
  const [jobs, labels] = await Promise.all([tradeJobs(), categoryLabels()]);
  const { history } = bucket(jobs);
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-2xl">History</h1>
      {history.length ? (
        <div className="space-y-2">
          {history.map((j) => (
            <TradeJobCard key={j.id} job={j} category={labels.get(j.category ?? "")} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Finished and closed jobs show up here.</p>
      )}
    </div>
  );
}
