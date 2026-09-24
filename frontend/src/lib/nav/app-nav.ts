import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  Bell,
  Building2,
  Package,
  QrCode,
  ScrollText,
  Ticket,
  Users,
  Wrench,
} from "lucide-react";
import type { UserRole } from "@/lib/auth/roles";

export type AppNavItem = {
  id: string;
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  roles: readonly UserRole[];
};

export type BreadcrumbItem = {
  href?: string;
  label: string;
};

const ALL_ROLES = ["CR", "MAINTENANCE_WORKER", "ADMIN"] as const satisfies readonly UserRole[];

export const APP_NAV_ITEMS: readonly AppNavItem[] = [
  {
    id: "home",
    href: "/app",
    label: "Overview",
    description: "Role home for the signed-in account",
    icon: LayoutDashboard,
    roles: ALL_ROLES,
  },
  {
    id: "report",
    href: "/app/report",
    label: "Report issue",
    description: "Create a ticket for an assigned classroom",
    icon: ClipboardList,
    roles: ["CR"],
  },
  {
    id: "quickfix",
    href: "/app/quickfix",
    label: "QuickFix",
    description: "Shorter-path ticket channel for assigned classrooms",
    icon: QrCode,
    roles: ["CR", "ADMIN"],
  },
  {
    id: "tickets",
    href: "/app/tickets",
    label: "Tickets",
    description: "Tickets visible to the signed-in role",
    icon: Ticket,
    roles: ALL_ROLES,
  },
  {
    id: "work",
    href: "/app/work",
    label: "Assigned work",
    description: "Queue of tickets assigned to the worker",
    icon: Wrench,
    roles: ["MAINTENANCE_WORKER"],
  },
  {
    id: "users",
    href: "/app/users",
    label: "Users",
    description: "Campus accounts and roles",
    icon: Users,
    roles: ["ADMIN"],
  },
  {
    id: "classrooms",
    href: "/app/classrooms",
    label: "Classrooms",
    description: "Rooms, sections, and assignments",
    icon: Building2,
    roles: ["ADMIN"],
  },
  {
    id: "assets",
    href: "/app/assets",
    label: "Assets",
    description: "Classroom equipment records",
    icon: Package,
    roles: ["ADMIN"],
  },
  {
    id: "analytics",
    href: "/app/analytics",
    label: "Analytics",
    description: "Aggregations from persisted tickets",
    icon: BarChart3,
    roles: ["ADMIN"],
  },
  {
    id: "audit",
    href: "/app/audit",
    label: "Audit log",
    description: "Append-only administrative events",
    icon: ScrollText,
    roles: ["ADMIN"],
  },
  {
    id: "notifications",
    href: "/app/notifications",
    label: "Notifications",
    description: "In-app notices for the signed-in user",
    icon: Bell,
    roles: ALL_ROLES,
  },
] as const;

export function navigationForRole(role: UserRole): AppNavItem[] {
  return APP_NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function navItemForPath(pathname: string): AppNavItem | undefined {
  const exact = APP_NAV_ITEMS.find((item) => item.href === pathname);
  if (exact) {
    return exact;
  }
  return APP_NAV_ITEMS.filter((item) => item.href !== "/app" && pathname.startsWith(`${item.href}/`)).sort(
    (a, b) => b.href.length - a.href.length,
  )[0];
}

export function breadcrumbsForPath(pathname: string): BreadcrumbItem[] {
  const ticketDetail = pathname.match(/^\/app\/tickets\/[^/]+$/);
  if (ticketDetail) {
    return [
      { href: "/app", label: "Overview" },
      { href: "/app/tickets", label: "Tickets" },
      { label: "Ticket details" },
    ];
  }
  const current = navItemForPath(pathname);
  if (!current || current.href === "/app") {
    return [{ label: "Overview" }];
  }
  return [{ href: "/app", label: "Overview" }, { label: current.label }];
}

export function canAccessPath(role: UserRole, pathname: string): boolean {
  const item = navItemForPath(pathname);
  if (!item) {
    return false;
  }
  return item.roles.includes(role);
}
