"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { BrandMark } from "@/components/layout/brand-mark";
import { AppNavList } from "@/components/app/app-nav-list";
import { AppBreadcrumbs } from "@/components/app/app-breadcrumbs";
import { UserMenu } from "@/components/app/user-menu";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { cn } from "@/lib/utils";
import { siteName } from "@/lib/site";
import { sessionRoleLabel, type SessionUser } from "@/lib/auth/roles";
import { activeNavigationHref, breadcrumbsForPath, navigationForRole } from "@/lib/nav/app-nav";

export type AppShellProps = {
  session: SessionUser;
  children: ReactNode;
};

export function AppShell({ session, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const items = navigationForRole(session.role, session.maintenanceCoordinator);
  const navigationRole = session.maintenanceCoordinator ? "ADMIN" : session.role;
  const crumbs = breadcrumbsForPath(pathname, navigationRole, session.maintenanceCoordinator);
  const activeHref = activeNavigationHref(pathname, navigationRole);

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
    <div className="night-backdrop flex min-h-dvh bg-background">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <aside
        id="desktop-sidebar"
        className={cn(
          "night-sidebar sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground motion-safe:transition-[width] motion-safe:duration-300 motion-safe:ease-in-out lg:flex",
          sidebarOpen ? "w-64" : "w-16",
        )}
      >
        <div className={cn("pt-5 pb-4", sidebarOpen ? "px-4" : "px-2")}>
          <Link
            href="/app"
            title={sidebarOpen ? undefined : siteName}
            className={cn(
              "flex items-center rounded-lg font-heading text-xl font-semibold tracking-tight text-foreground",
              sidebarOpen ? "gap-2.5" : "justify-center",
            )}
          >
            <BrandMark />
            <span className={sidebarOpen ? "truncate" : "sr-only"}>{siteName}</span>
          </Link>
          {sidebarOpen && (
            <p className="mt-5 truncate rounded-lg bg-muted px-3 py-2 text-sm font-medium">
              {sessionRoleLabel(session)}
            </p>
          )}
        </div>
        <nav aria-label="Application" className={cn("flex-1 overflow-y-auto px-2 pb-3", sidebarOpen && "px-3")}>
          <AppNavList items={items} activeHref={activeHref} collapsed={!sidebarOpen} />
        </nav>
        <div className={cn("border-t border-sidebar-border p-2", sidebarOpen && "p-3")}>
          <Button
            type="button"
            variant="ghost"
            size={sidebarOpen ? "sm" : "icon"}
            className={cn(
              "w-full text-sidebar-foreground hover:bg-destructive/10 hover:text-destructive",
              sidebarOpen && "justify-start gap-2 text-xs",
            )}
            title={sidebarOpen ? undefined : "Sign out"}
            onClick={() => void handleSignOut()}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className={sidebarOpen ? undefined : "sr-only"}>Sign out</span>
          </Button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="night-toolbar sticky top-0 z-30 flex min-h-16 items-center gap-1 border-b bg-card px-3 sm:gap-3 sm:px-6 lg:px-8">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="hidden shrink-0 lg:inline-flex"
            aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            aria-expanded={sidebarOpen}
            aria-controls="desktop-sidebar"
            onClick={() => setSidebarOpen((open) => !open)}
          >
            {sidebarOpen ? <PanelLeftClose aria-hidden="true" /> : <PanelLeftOpen aria-hidden="true" />}
          </Button>
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={<Button type="button" variant="outline" size="icon" className="size-11 lg:hidden" aria-label="Open menu" />}
            >
              <Menu className="size-4" />
            </SheetTrigger>
            <SheetContent side="left" className="flex w-72 max-w-[90vw] flex-col justify-between overflow-y-auto overscroll-contain p-0 lg:hidden">
              <div>
                <SheetHeader className="border-b border-border">
                  <SheetTitle>{siteName}</SheetTitle>
                </SheetHeader>
                <nav aria-label="Application" className="p-3">
                  <AppNavList items={items} activeHref={activeHref} variant="mobile" onNavigate={() => setMobileOpen(false)} />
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
                  <span>Sign out</span>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
          <div className="min-w-0 flex-1">
            <p className="truncate px-1 text-sm font-semibold sm:hidden">{crumbs.at(-1)?.label}</p>
            <div className="hidden sm:block">
              <AppBreadcrumbs items={crumbs} />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <NotificationCenter />
            <UserMenu session={session} />
          </div>
        </header>
        <main id="main-content" className="mx-auto w-full max-w-[90rem] min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
