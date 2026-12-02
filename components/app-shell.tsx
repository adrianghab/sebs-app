import Image from "next/image";
import Link from "next/link";
import { LogoutButton } from "@/components/logout-button";
import { NavLinks, type NavItem } from "@/components/nav-links";

/** Header with logo and nav on desktop; bottom tab bar on phones. */
export function AppShell({
  nav,
  home,
  actions,
  children,
}: {
  nav: NavItem[];
  home: string;
  /** Extra header buttons, left of Sign out (e.g. the owner's Settings link). */
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="sticky top-0 z-30 border-b bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link href={home} className="shrink-0">
            <Image src="/logo.png" alt="Elements Defence" width={110} height={50} priority />
          </Link>
          <nav className="hidden flex-1 md:block">
            <NavLinks items={nav} variant="top" />
          </nav>
          <div className="ml-auto flex items-center gap-1">
            {actions}
            <LogoutButton compact />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-4 md:pb-10">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        <NavLinks items={nav} variant="bottom" />
      </nav>
    </div>
  );
}
