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
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium outline-none transition-all duration-150 focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                variant === "sidebar"
                  ? active
                    ? "bg-white/10 text-white font-semibold shadow-2xs border-l-2 border-sidebar-primary pl-2.5"
                    : "text-sidebar-foreground/80 hover:bg-white/5 hover:text-white"
                  : active
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-foreground hover:bg-muted",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
