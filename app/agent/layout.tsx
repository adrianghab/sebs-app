import { AppShell } from "@/components/app-shell";
import type { NavItem } from "@/components/nav-links";
import { requireAgent } from "@/lib/auth";

export default async function AgentLayout({ children }: { children: React.ReactNode }) {
  await requireAgent();
  const nav: NavItem[] = [
    { href: "/agent", label: "Jobs", icon: "jobs", exact: true },
    { href: "/agent/jobs/new", label: "New request", icon: "offers" },
  ];
  return (
    <AppShell nav={nav} home="/agent">
      {children}
    </AppShell>
  );
}
