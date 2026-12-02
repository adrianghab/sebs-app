import Image from "next/image";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyCustomerToken } from "@/lib/customer-link";
import { firstName } from "@/lib/format";
import { RatingForm, Thanks } from "./rating-client";

export const metadata = { title: "How did we go?", robots: { index: false, follow: false } };

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = verifyCustomerToken(token, "review");
  const googleUrl = process.env.GOOGLE_REVIEW_URL ?? null;

  let content: React.ReactNode;
  if (!link) {
    content = <p className="text-sm">This link has expired. Thanks for thinking of us.</p>;
  } else {
    const admin = createAdminClient();
    const [{ data: job }, { data: review }] = await Promise.all([
      admin
        .from("jobs")
        .select("id, address, customer:customers ( name ), trade:trades!jobs_assigned_trade_id_fkey ( business_name )")
        .eq("id", link.jobId)
        .maybeSingle(),
      admin.from("job_reviews").select("rating").eq("job_id", link.jobId).maybeSingle(),
    ]);
    if (!job) content = <p className="text-sm">We couldn&apos;t find that job.</p>;
    else if (review) content = <Thanks googleUrl={googleUrl} />;
    else
      content = (
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl">How did we go, {firstName(job.customer?.name)}?</h1>
            <p className="mt-1 text-sm text-charcoal">
              {job.trade?.business_name ?? "Our team"} at {job.address}
            </p>
          </div>
          <RatingForm token={token} googleUrl={googleUrl} />
        </div>
      );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-6">
      <Image src="/logo.png" alt="Elements Defence" width={150} height={67} priority />
      {content}
      <p className="mt-auto text-center text-xs text-muted-foreground">Elements Defence · Manly NSW</p>
    </main>
  );
}
