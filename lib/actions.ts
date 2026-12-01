export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

/** Turn a Supabase/Postgres error into a sentence a tradie can read. */
export function friendlyError(error: { message?: string; code?: string } | null | undefined): string {
  if (!error) return "Something went wrong. Try again.";
  if (error.code === "42501") return "You don't have permission to do that.";
  if (error.code === "P0002") return "That item no longer exists.";
  return error.message?.replace(/^.*?ERROR:\s*/, "") || "Something went wrong. Try again.";
}

export function fail(error: unknown): { ok: false; error: string } {
  if (error && typeof error === "object" && "message" in error) {
    return { ok: false, error: friendlyError(error as { message?: string; code?: string }) };
  }
  return { ok: false, error: typeof error === "string" ? error : "Something went wrong. Try again." };
}
