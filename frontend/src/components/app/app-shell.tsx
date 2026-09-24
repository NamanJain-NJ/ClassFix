"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { AppNavList } from "@/components/app/app-nav-list";
import { AppBreadcrumbs } from "@/components/app/app-breadcrumbs";
import { UserMenu } from "@/components/app/user-menu";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { siteName } from "@/lib/site";
import { ROLE_LABELS, type SessionUser } from "@/lib/auth/roles";
import { breadcrumbsForPath, navigationForRole } from "@/lib/nav/app-nav";

export type AppShellProps = {
  session: SessionUser;
  children: ReactNode;
};

export function AppShell({ session, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const items = navigationForRole(session.role);
  const crumbs = breadcrumbsForPath(pathname);

  async function handleSignOut() {
    try {
      await ensureCsrfCookie();
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore
    } finally {
      window.location.href = "/access";
    }
  }

  return (
    <div className="flex min-h-full bg-background">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <aside className="hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
        <div className="border-b border-sidebar-border px-4 py-4">
          <Link href="/app" className="block font-heading text-base font-semibold tracking-tight">
            {siteName}
          </Link>
          <p className="mt-1 text-xs text-sidebar-foreground/75">{ROLE_LABELS[session.role]}</p>
        </div>
        <nav aria-label="Application" className="flex-1 overflow-y-auto p-3">
          <AppNavList items={items} />
        </nav>
        <div className="border-t border-sidebar-border p-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-2 text-xs text-sidebar-foreground/80 hover:text-destructive hover:bg-destructive/10"
            onClick={() => void handleSignOut()}
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out / Switch</span>
          </Button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-border bg-card px-3 py-2.5 sm:px-6">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={<Button type="button" variant="outline" size="icon" className="md:hidden" aria-label="Open menu" />}
            >
              <Menu className="size-4" />
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0 md:hidden flex flex-col justify-between">
              <div>
                <SheetHeader className="border-b border-border">
                  <SheetTitle>{siteName}</SheetTitle>
                </SheetHeader>
                <nav aria-label="Application" className="p-3">
                  <AppNavList items={items} variant="mobile" onNavigate={() => setMobileOpen(false)} />
                </nav>
              </div>
              <div className="border-t border-border p-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start gap-2 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  onClick={() => void handleSignOut()}
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign out / Switch</span>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
          <div className="min-w-0 flex-1">
            <AppBreadcrumbs items={crumbs} />
          </div>
          <NotificationCenter />
          <UserMenu session={session} />
        </header>
        <main id="main-content" className="flex-1 overflow-y-auto px-3 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
