"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { AppNavItem } from "@/lib/nav/app-nav";

export function AppNavList({
  items,
  activeHref,
  onNavigate,
  variant = "sidebar",
  collapsed = false,
}: {
  items: readonly AppNavItem[];
  activeHref?: string;
  onNavigate?: () => void;
  variant?: "sidebar" | "mobile";
  collapsed?: boolean;
}) {
  const pathname = usePathname();

  return (
    <ul className="workspace-nav flex flex-col gap-0.5">
      {items.map((item) => {
        const Icon = item.icon;
        const exact = pathname === item.href;
        const active = activeHref === item.href;
        return (
          <li key={item.id}>
            <Link
              href={item.href}
              aria-current={exact ? "page" : active ? "location" : undefined}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center min-h-11 rounded-lg py-2 text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                collapsed ? "justify-center" : "gap-3 px-3",
                variant === "sidebar"
                  ? active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
                    : "text-sidebar-foreground hover:bg-muted hover:text-foreground"
                  : active
                    ? "bg-primary/10 text-primary font-bold"
                    : "text-foreground hover:bg-muted",
              )}
            >
              <Icon className="size-[18px] shrink-0" aria-hidden />
              <span className={collapsed ? "sr-only" : "min-w-0 truncate"}>{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
