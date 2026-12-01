import Image from "next/image";
import { CalendarCheck } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyCustomerToken } from "@/lib/customer-link";
import { firstName, timeWindow } from "@/lib/format";
import { CustomerTimes } from "./customer-client";

export const metadata = { title: "Pick a time", robots: { index: false, follow: false } };

export default async function CustomerPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = verifyCustomerToken(token);

  let content: React.ReactNode;
  if (!link) {
    content = <Message title="This link has expired">Give Seb a call on the number in your email and he&apos;ll send a new one.</Message>;
  } else {
    const admin = createAdminClient();
    const { data: job } = await admin
      .from("jobs")
      .select(
        `id, status, address, scheduled_start, scheduled_end,
         customer:customers ( name ),
         category:trade_categories ( label ),
         trade:trades!jobs_assigned_trade_id_fkey ( business_name ),
         times:time_options ( id, starts_at, ends_at, proposed_by )`,
      )
      .eq("id", link.jobId)
      .maybeSingle();

    if (!job || job.status === "cancelled") {
      content = <Message title="This job is no longer active">Get in touch with Seb if you think that&apos;s wrong.</Message>;
    } else if (job.scheduled_start) {
      content = (
        <Message title="You're booked in" icon>
          <strong>{timeWindow(job.scheduled_start, job.scheduled_end)}</strong>
          <br />
          {job.trade?.business_name} at {job.address}. A calendar invite is in your email.
        </Message>
      );
    } else if (job.status !== "accepted") {
      content = <Message title="Nothing to pick yet">Seb will email you when it&apos;s time to choose.</Message>;
    } else {
      const tradeTimes = job.times.filter((t) => t.proposed_by === "trade").sort((a, b) => a.starts_at.localeCompare(b.starts_at));
      const myTimes = job.times.filter((t) => t.proposed_by === "customer").sort((a, b) => a.starts_at.localeCompare(b.starts_at));
      content = (
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl">Hi {firstName(job.customer?.name)}, when suits you?</h1>
            <p className="mt-1 text-sm text-charcoal">
              {job.trade?.business_name ?? "Your tradie"} is doing the {job.category?.label?.toLowerCase() ?? "work"} at {job.address}.
            </p>
          </div>
          <CustomerTimes token={token} tradeTimes={tradeTimes} myTimes={myTimes} tradeName={job.trade?.business_name ?? "Your tradie"} />
        </div>
      );
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-6">
      <Image src="/logo.png" alt="Elements Defence" width={150} height={67} priority />
      {content}
      <p className="mt-auto text-center text-xs text-muted-foreground">Elements Defence · Manly NSW</p>
    </main>
  );
}

function Message({ title, icon, children }: { title: string; icon?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-2 rounded-lg border bg-card p-5">
      {icon ? <CalendarCheck className="size-8 text-brand" /> : null}
      <h1 className="text-xl">{title}</h1>
      <p className="text-sm">{children}</p>
    </div>
  );
}
