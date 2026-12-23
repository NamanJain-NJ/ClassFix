import { describe, expect, it } from "vitest";
import { displayInitials, isUserRole } from "@/lib/auth/roles";
import { parseSessionUser } from "@/lib/auth/parse-session";
import {
  activeNavigationHref,
  breadcrumbsForPath,
  canAccessPath,
  navigationForRole,
} from "@/lib/nav/app-nav";
import { pageCount } from "@/components/ui/data-pagination";
import { isTicketStatus } from "@/lib/tickets/status";

describe("roles", () => {
  it("accepts only the three product roles", () => {
    expect(isUserRole("CR")).toBe(true);
    expect(isUserRole("GUEST")).toBe(false);
  });

  it("builds initials from a display name", () => {
    expect(displayInitials("Naman Jain")).toBe("NJ");
    expect(displayInitials("  ")).toBe("?");
  });
});

describe("session payload", () => {
  it("rejects incomplete profiles and password fields are ignored", () => {
    expect(parseSessionUser({ id: "1", displayName: "Ada", email: "ada@test.local", role: "CR" })).toEqual({
      id: "1",
      displayName: "Ada",
      email: "ada@test.local",
      role: "CR",
    });
    expect(parseSessionUser({ id: "1", displayName: "Ada", email: "ada@test.local", role: "GUEST" })).toBeNull();
    expect(
      parseSessionUser({
        id: "1",
        displayName: "Ada",
        email: "ada@test.local",
        role: "CR",
        passwordHash: "should-not-be-used",
      }),
    ).toEqual({
      id: "1",
      displayName: "Ada",
      email: "ada@test.local",
      role: "CR",
    });
  });
});

describe("navigation", () => {
  it.each(["CR", "MAINTENANCE_WORKER", "ADMIN"] as const)(
    "omits the standalone notifications module for %s",
    (role) => {
      expect(navigationForRole(role).some((item) => item.href === "/app/notifications")).toBe(false);
    },
  );

  it("hides admin destinations from CR", () => {
    const hrefs = navigationForRole("CR").map((item) => item.href);
    expect(hrefs).toContain("/app/report");
    expect(hrefs).not.toContain("/app/users");
    expect(hrefs).not.toContain("/app/audit");
  });

  it("shows the technician profile and work queues", () => {
    expect(navigationForRole("MAINTENANCE_WORKER").map((item) => item.href))
      .toEqual(["/app", "/app/profile", "/app/work", "/app/repair-tickets", "/app/oversight"]);
  });

  it("gives admin management destinations without worker-only work", () => {
    const hrefs = navigationForRole("ADMIN").map((item) => item.href);
    expect(hrefs).toContain("/app/users");
    expect(hrefs).toContain("/app/workers");
    expect(hrefs).not.toContain("/app/work");
  });

  it("limits the coordinator workspace to the maintenance modules", () => {
    const session = parseSessionUser({
      id: "1",
      displayName: "Ada",
      email: "ada@test.local",
      role: "MAINTENANCE_WORKER",
      maintenanceCoordinator: true,
    });

    expect(session?.maintenanceCoordinator).toBe(true);
    const coordinatorLinks = navigationForRole("MAINTENANCE_WORKER", session?.maintenanceCoordinator);
    expect(coordinatorLinks.map(({ href }) => href)).toEqual([
      "/app", "/app/quickfix", "/app/oversight", "/app/repair-tickets",
      "/app/work", "/app/workers", "/app/classrooms", "/app/assets",
    ]);
    for (const { href } of coordinatorLinks) {
      expect(canAccessPath("MAINTENANCE_WORKER", href, true)).toBe(true);
    }
    for (const href of ["/app/users", "/app/analytics", "/app/audit"]) {
      expect(canAccessPath("MAINTENANCE_WORKER", href, true)).toBe(false);
    }
    expect(canAccessPath("MAINTENANCE_WORKER", "/app/work/dispatch", true)).toBe(true);
    expect(canAccessPath("MAINTENANCE_WORKER", "/app/report", true)).toBe(false);
  });

  it("does not treat hidden nav as access", () => {
    expect(canAccessPath("CR", "/app/users")).toBe(false);
    expect(canAccessPath("ADMIN", "/app/users")).toBe(true);
    expect(canAccessPath("CR", "/app/workers")).toBe(false);
    expect(canAccessPath("MAINTENANCE_WORKER", "/app/workers")).toBe(false);
    expect(canAccessPath("MAINTENANCE_WORKER", "/app/assets")).toBe(false);
    expect(canAccessPath("MAINTENANCE_WORKER", "/app/audit")).toBe(false);
    expect(canAccessPath("ADMIN", "/app/workers")).toBe(true);
  });

  it("groups Maintenance ticket workflows under Ticket Oversight", () => {
    const adminHrefs = navigationForRole("ADMIN").map((item) => item.href);
    const maintenanceHrefs = navigationForRole("MAINTENANCE_WORKER").map((item) => item.href);
    expect(adminHrefs).toContain("/app/oversight");
    expect(adminHrefs).not.toContain("/app/repair-tickets");
    expect(maintenanceHrefs).toContain("/app/repair-tickets");
    expect(maintenanceHrefs).not.toContain("/app/quickfix");
    expect(adminHrefs).not.toContain("/app/quickfix");
    expect(maintenanceHrefs).toContain("/app/oversight");
    expect(canAccessPath("MAINTENANCE_WORKER", "/app/oversight")).toBe(true);
    expect(canAccessPath("ADMIN", "/app/repair-tickets")).toBe(false);
    expect(activeNavigationHref("/app/tickets/42", "ADMIN")).toBe("/app/oversight");
    expect(activeNavigationHref("/app/tickets/42", "MAINTENANCE_WORKER")).toBe("/app/oversight");
    expect(activeNavigationHref("/app/work/dispatch", "MAINTENANCE_WORKER")).toBe("/app/oversight");
    expect(breadcrumbsForPath("/app/tickets/42", "ADMIN")[1]).toEqual({
      href: "/app/oversight", label: "Campus ticket oversight",
    });
  });

  it("builds breadcrumbs from the path", () => {
    expect(breadcrumbsForPath("/app/tickets")).toEqual([
      { href: "/app", label: "Overview" },
      { label: "Tickets" },
    ]);
    expect(breadcrumbsForPath("/app/tickets/42")).toEqual([
      { href: "/app", label: "Overview" },
      { href: "/app/tickets", label: "Tickets" },
      { label: "Ticket details" },
    ]);
  });
});

describe("safe next path", () => {
  it("only allows classroom QR reports and numeric ticket details", async () => {
    const { safeNextPath } = await import("@/lib/auth/safe-next");
    expect(safeNextPath("/report/abcdefghijklmnop")).toBe("/report/abcdefghijklmnop");
    expect(safeNextPath("https://evil.example/report/x")).toBe("/app");
    expect(safeNextPath("/app/classrooms")).toBe("/app");
    expect(safeNextPath("/app/tickets/42")).toBe("/app/tickets/42");
    expect(safeNextPath("/app/tickets/42?next=https://evil.example")).toBe("/app");
    expect(canAccessPath("MAINTENANCE_WORKER", "/app/profile", true)).toBe(false);
  });
});

describe("pagination math", () => {
  it("returns no pages for an invalid page size", () => {
    expect(pageCount(10, 0)).toBe(0);
  });

  it("rounds up the last page", () => {
    expect(pageCount(35, 10)).toBe(4);
  });
});

describe("ticket status", () => {
  it("rejects unknown statuses", () => {
    expect(isTicketStatus("OPEN")).toBe(true);
    expect(isTicketStatus("DONE")).toBe(false);
  });
});
