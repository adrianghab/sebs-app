"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAgent } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/actions";
import { notifyAgentRequest } from "@/lib/notify";

export async function submitRequest(input: {
  address: string;
  suburb: string;
  description: string;
  category: string;
  needsInspection: boolean;
}): Promise<ActionResult<{ id: string }>> {
  const session = await requireAgent();
  const supabase = await createClient();
  const description = input.needsInspection
    ? `${input.description.trim()}\n\n(Agent can't take photos: please send someone to inspect.)`
    : input.description;
  const { data, error } = await supabase.rpc("agent_submit_job", {
    p_address: input.address,
    p_suburb: input.suburb,
    p_description: description,
    p_category: input.category || undefined,
  });
  if (error) return fail(error);
  after(() => notifyAgentRequest(data, session.profile.full_name ?? session.email ?? "an agent"));
  revalidatePath("/agent");
  revalidatePath("/owner");
  return { ok: true, data: { id: data } };
}

export async function addAgentPhoto(jobId: string, path: string): Promise<ActionResult> {
  const session = await requireAgent();
  if (!path.startsWith(`${jobId}/lead/`)) return { ok: false, error: "Bad photo path" };
  const supabase = await createClient();
  const { error } = await supabase.from("job_photos").insert({ job_id: jobId, kind: "lead", storage_path: path, uploaded_by: session.userId });
  if (error) return fail(error);
  revalidatePath(`/agent/jobs/${jobId}`);
  return { ok: true };
}
