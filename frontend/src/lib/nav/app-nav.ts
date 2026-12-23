import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  ClipboardList,
  HardHat,
  LayoutDashboard,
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
    id: "profile",
    href: "/app/profile",
    label: "My profile",
    description: "Technician account, task history, and assignment alerts",
    icon: HardHat,
    roles: ["MAINTENANCE_WORKER"],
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
    roles: ["CR", "MAINTENANCE_WORKER"],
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
    id: "oversight",
    href: "/app/oversight",
    label: "Campus ticket oversight",
    description: "Monitor campus repair and verification status",
    icon: Ticket,
    roles: ["ADMIN", "MAINTENANCE_WORKER"],
  },
  {
    id: "repair-tickets",
    href: "/app/repair-tickets",
    label: "Repair tickets",
    description: "Find available work and review repair history",
    icon: ClipboardList,
    roles: ["MAINTENANCE_WORKER"],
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
    id: "workers",
    href: "/app/workers",
    label: "Workers",
    description: "Maintenance worker profiles, availability, and assignments",
    icon: HardHat,
    roles: ["ADMIN"],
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
] as const;

const COORDINATOR_NAV_IDS = new Set([
  "home", "quickfix", "oversight", "repair-tickets", "work", "workers", "classrooms", "assets",
]);

const TICKET_DESTINATION: Record<UserRole, string> = {
  ADMIN: "/app/oversight",
  MAINTENANCE_WORKER: "/app/oversight",
  CR: "/app/tickets",
};

export function navigationForRole(role: UserRole, maintenanceCoordinator = false): AppNavItem[] {
  if (maintenanceCoordinator && role === "MAINTENANCE_WORKER") {
    return APP_NAV_ITEMS.filter((item) => COORDINATOR_NAV_IDS.has(item.id));
  }
  if (role === "MAINTENANCE_WORKER") {
    const allowed = APP_NAV_ITEMS.filter((item) => item.roles.includes(role));
    return ["home", "profile", "work", "repair-tickets", "oversight"]
      .flatMap((id) => allowed.filter((item) => item.id === id))
      .map((item) => item.id === "oversight" ? { ...item, label: "Ticket Oversight" } : item);
  }
  return APP_NAV_ITEMS.filter((item) =>
    item.roles.includes(role) && (item.id !== "tickets" || role === "CR"),
  );
}

export function activeNavigationHref(pathname: string, role: UserRole): string | undefined {
  const item = navItemForPath(pathname);
  if (role === "MAINTENANCE_WORKER" && (pathname === "/app/work/dispatch" || item?.id === "quickfix")) {
    return "/app/oversight";
  }
  return item?.id === "tickets" ? TICKET_DESTINATION[role] : item?.href;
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

export function breadcrumbsForPath(
  pathname: string, role: UserRole = "CR", maintenanceCoordinator = false,
): BreadcrumbItem[] {
  const ticketDetail = pathname.match(/^\/app\/tickets\/[^/]+$/);
  if (ticketDetail) {
    const href = TICKET_DESTINATION[role];
    const label = role === "MAINTENANCE_WORKER" ? "Ticket Oversight" : navItemForPath(href)?.label ?? "Tickets";
    return [
      { href: "/app", label: "Overview" },
      { href, label },
      { label: "Ticket details" },
    ];
  }
  const current = navItemForPath(pathname);
  if (!current || current.href === "/app") {
    return [{ label: maintenanceCoordinator ? "Maintenance Coordination" : role === "ADMIN" ? "System Administration" : role === "MAINTENANCE_WORKER" ? "Maintenance Overview" : "Overview" }];
  }
  if (role === "MAINTENANCE_WORKER" && current.href !== "/app/oversight"
      && activeNavigationHref(pathname, role) === "/app/oversight") {
    return [{ href: "/app", label: "Overview" }, { href: "/app/oversight", label: "Ticket Oversight" }, { label: current.label }];
  }
  const label = role === "MAINTENANCE_WORKER" && current.id === "oversight" ? "Ticket Oversight" : current.label;
  return [{ href: "/app", label: "Overview" }, { label }];
}

export function canAccessPath(role: UserRole, pathname: string, maintenanceCoordinator = false): boolean {
  if (pathname === "/app/work/dispatch") return role === "MAINTENANCE_WORKER" && maintenanceCoordinator;
  const item = navItemForPath(pathname);
  if (!item) {
    return false;
  }
  if (maintenanceCoordinator && role === "MAINTENANCE_WORKER") {
    return COORDINATOR_NAV_IDS.has(item.id) || item.id === "tickets";
  }
  return item.roles.includes(role);
}
