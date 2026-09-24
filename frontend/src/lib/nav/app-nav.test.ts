import { describe, expect, it } from "vitest";
import { displayInitials, isUserRole } from "@/lib/auth/roles";
import { parseSessionUser } from "@/lib/auth/parse-session";
import {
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
  it("hides admin destinations from CR", () => {
    const hrefs = navigationForRole("CR").map((item) => item.href);
    expect(hrefs).toContain("/app/report");
    expect(hrefs).not.toContain("/app/users");
    expect(hrefs).not.toContain("/app/audit");
  });

  it("limits the worker to assigned work and shared items", () => {
    const hrefs = navigationForRole("MAINTENANCE_WORKER").map((item) => item.href);
    expect(hrefs).toContain("/app/work");
    expect(hrefs).not.toContain("/app/report");
    expect(hrefs).not.toContain("/app/users");
  });

  it("gives admin management destinations without worker-only work", () => {
    const hrefs = navigationForRole("ADMIN").map((item) => item.href);
    expect(hrefs).toContain("/app/users");
    expect(hrefs).not.toContain("/app/work");
  });

  it("does not treat hidden nav as access", () => {
    expect(canAccessPath("CR", "/app/users")).toBe(false);
    expect(canAccessPath("ADMIN", "/app/users")).toBe(true);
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
  it("only allows classroom report QR destinations", async () => {
    const { safeNextPath } = await import("@/lib/auth/safe-next");
    expect(safeNextPath("/report/abcdefghijklmnop")).toBe("/report/abcdefghijklmnop");
    expect(safeNextPath("https://evil.example/report/x")).toBe("/app");
    expect(safeNextPath("/app/classrooms")).toBe("/app");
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
