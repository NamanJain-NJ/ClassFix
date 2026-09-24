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
    <div className="flex min-h-screen bg-background">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      {/* Desktop Persistent Full-Height Sticky Sidebar */}
      <aside className="sticky top-0 z-30 hidden h-screen h-dvh w-68 lg:w-72 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
        <div className="border-b border-sidebar-border px-5 py-4">
          <Link
            href="/app"
            className="flex items-center gap-2.5 font-heading text-base font-bold tracking-tight text-white hover:opacity-95 transition-opacity"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground font-black text-xs shadow-xs">
              CF
            </div>
            <div>
              <span className="block leading-tight text-sm font-bold text-white tracking-tight">{siteName}</span>
              <span className="block text-[10px] font-semibold tracking-wider text-sidebar-foreground/70 uppercase">Campus Operations</span>
            </div>
          </Link>
          <div className="mt-3 flex items-center justify-between rounded-md bg-white/5 px-3 py-1.5 text-xs text-sidebar-foreground/90 border border-white/10">
            <span className="font-semibold text-sm truncate">{ROLE_LABELS[session.role]}</span>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Live</span>
            </div>
          </div>
        </div>

        <nav aria-label="Application" className="flex-1 overflow-y-auto p-3.5 space-y-1">
          <AppNavList items={items} />
        </nav>

        <div className="border-t border-sidebar-border p-3.5 space-y-2 bg-black/10">
          <div className="px-2 py-1">
            <p className="text-xs font-semibold text-sidebar-foreground truncate">{session.displayName}</p>
            <p className="text-[11px] text-sidebar-foreground/60 truncate">{session.email}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="default"
            className="w-full justify-start gap-2.5 text-sm font-medium text-sidebar-foreground/80 hover:text-destructive hover:bg-destructive/15 transition-colors"
            onClick={() => void handleSignOut()}
          >
            <LogOut className="h-4.5 w-4.5" />
            <span>Sign out / Switch</span>
          </Button>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex min-w-0 flex-1 flex-col min-h-screen">
        <header className="sticky top-0 z-20 flex items-center gap-3.5 border-b border-border bg-card/90 backdrop-blur-md px-4 py-3 sm:px-8">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={<Button type="button" variant="outline" size="icon" className="md:hidden size-10" aria-label="Open menu" />}
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="left" className="w-80 max-w-[85vw] p-0 md:hidden flex flex-col justify-between h-screen h-dvh bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
              <div>
                <SheetHeader className="border-b border-sidebar-border p-5 text-left">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground font-black text-xs">
                      CF
                    </div>
                    <div>
                      <SheetTitle className="text-base font-bold text-white">{siteName}</SheetTitle>
                      <p className="text-[10px] uppercase font-semibold text-sidebar-foreground/75 tracking-wider">Campus Operations</p>
                    </div>
                  </div>
                </SheetHeader>
                <nav aria-label="Application" className="p-3.5 space-y-1">
                  <AppNavList items={items} variant="sidebar" onNavigate={() => setMobileOpen(false)} />
                </nav>
              </div>
              <div className="border-t border-sidebar-border p-4 bg-black/10">
                <div className="px-2 py-1 mb-2">
                  <p className="text-xs font-semibold text-sidebar-foreground truncate">{session.displayName}</p>
                  <p className="text-[11px] text-sidebar-foreground/60 truncate">{session.email}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="default"
                  className="w-full justify-start gap-2.5 text-sm font-medium text-sidebar-foreground/80 hover:text-destructive hover:bg-destructive/15"
                  onClick={() => void handleSignOut()}
                >
                  <LogOut className="h-4.5 w-4.5" />
                  <span>Sign out / Switch</span>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
          <div className="min-w-0 flex-1">
            <AppBreadcrumbs items={crumbs} />
          </div>
          <div className="hidden lg:flex items-center gap-2 rounded-full border border-border/80 bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>Classroom Network</span>
          </div>
          <NotificationCenter />
          <UserMenu session={session} />
        </header>
        <main id="main-content" className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
