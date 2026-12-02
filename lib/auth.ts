import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type Trade = Database["public"]["Tables"]["trades"]["Row"];

export type Session = {
  userId: string;
  email: string | null;
  profile: Profile;
  trade: Trade | null;
};

/** The signed-in user's profile (and trade row, if any). Cached per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const [{ data: profile }, { data: trade }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", claims.sub).maybeSingle(),
    supabase.from("trades").select("*").eq("profile_id", claims.sub).maybeSingle(),
  ]);
  if (!profile) return null;
  return { userId: claims.sub, email: (claims.email as string) ?? null, profile, trade };
});

export async function requireOwner(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/auth/login");
  if (session.profile.role !== "owner") redirect("/");
  return session;
}

export async function requireTrade(): Promise<Session & { trade: Trade }> {
  const session = await getSession();
  if (!session) redirect("/auth/login");
  if (!session.trade || !session.trade.active) redirect("/");
  return session as Session & { trade: Trade };
}

export async function requireAgent(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/auth/login");
  if (session.profile.role !== "agent") redirect("/");
  return session;
}

export function homeFor(session: Session | null): string {
  if (!session) return "/auth/login";
  if (session.profile.role === "owner") return "/owner";
  if (session.profile.role === "agent") return "/agent";
  if (session.trade?.active) return "/trade";
  return "/auth/no-access";
}
