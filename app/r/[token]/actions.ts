"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { verifyCustomerToken } from "@/lib/customer-link";
import { fail, type ActionResult } from "@/lib/actions";

export async function submitRating(token: string, rating: number, comment: string): Promise<ActionResult> {
  const link = verifyCustomerToken(token, "review");
  if (!link) return { ok: false, error: "This link has expired." };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, error: "Pick a rating" };
  const { error } = await createAdminClient().rpc("customer_rate_job", {
    p_job_id: link.jobId,
    p_rating: rating,
    p_comment: comment.slice(0, 2000),
  });
  return error ? fail(error) : { ok: true };
}
