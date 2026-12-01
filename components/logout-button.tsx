"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();

  async function logout() {
    await createClient().auth.signOut();
    router.push("/auth/login");
    router.refresh();
  }

  return compact ? (
    <Button variant="ghost" size="icon" onClick={logout} aria-label="Sign out">
      <LogOut className="size-5" />
    </Button>
  ) : (
    <Button variant="outline" onClick={logout}>
      Sign out
    </Button>
  );
}
