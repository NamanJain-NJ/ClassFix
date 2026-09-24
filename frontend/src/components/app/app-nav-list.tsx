"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { AppNavItem } from "@/lib/nav/app-nav";

export function AppNavList({
  items,
  onNavigate,
  variant = "sidebar",
}: {
  items: readonly AppNavItem[];
  onNavigate?: () => void;
  variant?: "sidebar" | "mobile";
}) {
  const pathname = usePathname();

  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href;
        return (
          <li key={item.id}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2.5 px-3 py-2 text-sm font-medium outline-none transition-all duration-150 ease-in-out focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                variant === "sidebar"
                  ? active
                    ? "bg-white/10 text-white font-semibold shadow-xs border-l-4 border-sidebar-primary pl-2.5 rounded-r-md rounded-l-none"
                    : "text-sidebar-foreground/80 hover:bg-white/6 hover:text-white rounded-md"
                  : active
                    ? "bg-primary/10 text-primary font-semibold border-l-4 border-primary pl-2.5 rounded-r-md rounded-l-none"
                    : "text-foreground/80 hover:bg-muted hover:text-foreground rounded-md",
              )}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden />
              <span>{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
