import { AppShell } from "@/components/app-shell";
import type { NavItem } from "@/components/nav-links";
import { requireOwner } from "@/lib/auth";
import { openProblemCount } from "@/lib/queries/owner";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  await requireOwner();
  const problems = await openProblemCount();
  const nav: NavItem[] = [
    { href: "/owner", label: "Board", icon: "board", exact: true },
    { href: "/owner/problems", label: "Problems", icon: "problems", badge: problems },
    { href: "/owner/calendar", label: "Calendar", icon: "calendar" },
    { href: "/owner/money", label: "Money", icon: "money" },
    { href: "/owner/trades", label: "Trades", icon: "trades" },
  ];
  return (
    <AppShell nav={nav} home="/owner">
      {children}
    </AppShell>
  );
}
