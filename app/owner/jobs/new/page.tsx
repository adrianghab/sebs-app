import { createClient } from "@/lib/supabase/server";
import { categories } from "@/lib/queries/owner";
import { NewJobForm } from "./new-job-form";
import { PasteLead } from "./paste-lead";

export const metadata = { title: "New job" };

export default async function NewJobPage() {
  const supabase = await createClient();
  const [{ data: customers }, cats] = await Promise.all([
    supabase.from("customers").select("id, name, agency_name, email").order("name"),
    categories(),
  ]);
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-4 text-2xl">New job</h1>
      <PasteLead />
      <NewJobForm customers={customers ?? []} categories={cats.filter((c) => c.active)} />
    </div>
  );
}
