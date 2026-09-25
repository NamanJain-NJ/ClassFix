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
                "flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-[0.9375rem] font-medium outline-none transition-all duration-150 focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                variant === "sidebar"
                  ? active
                    ? "bg-white/12 text-white font-bold shadow-xs border-l-3 border-sidebar-primary pl-3"
                    : "text-sidebar-foreground/85 hover:bg-white/6 hover:text-white"
                  : active
                    ? "bg-primary/10 text-primary font-bold"
                    : "text-foreground hover:bg-muted",
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
