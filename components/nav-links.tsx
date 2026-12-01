"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  Hammer,
  Inbox,
  KanbanSquare,
  TriangleAlert,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = {
  board: KanbanSquare,
  problems: TriangleAlert,
  calendar: CalendarDays,
  money: Wallet,
  trades: Users,
  offers: Inbox,
  jobs: Hammer,
} satisfies Record<string, LucideIcon>;

export type NavItem = {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  badge?: number;
  exact?: boolean;
};

export function NavLinks({ items, variant }: { items: NavItem[]; variant: "top" | "bottom" }) {
  const pathname = usePathname();
  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  if (variant === "top") {
    return (
      <ul className="flex items-center gap-1">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className={cn(
                "relative rounded-md px-3 py-2 text-sm font-semibold text-charcoal transition-colors hover:bg-accent",
                isActive(item) && "bg-brand text-primary-foreground hover:bg-brand",
              )}
            >
              {item.label}
              {item.badge ? (
                <span className="ml-1.5 rounded-full bg-warning px-1.5 text-xs text-surface">{item.badge}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(item);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              className={cn(
                "relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-charcoal",
                active && "text-brand",
              )}
            >
              <span className="relative">
                <Icon className="size-6" aria-hidden />
                {item.badge ? (
                  <span className="absolute -right-3 -top-1.5 min-w-5 rounded-full bg-warning px-1 text-center text-[10px] text-surface">
                    {item.badge}
                  </span>
                ) : null}
              </span>
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
