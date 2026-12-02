import { createClient } from "@/lib/supabase/server";
import { requireAgent } from "@/lib/auth";
import { RequestForm } from "./request-form";

export const metadata = { title: "New request" };

export default async function NewRequestPage() {
  await requireAgent();
  const supabase = await createClient();
  const { data: cats } = await supabase.from("trade_categories").select("slug, label").eq("active", true).order("sort_order");
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-1 text-2xl">New request</h1>
      <p className="mb-5 text-sm text-muted-foreground">Seb gets it straight away and organises the right trade.</p>
      <RequestForm categories={cats ?? []} />
    </div>
  );
}
