import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/app/app-shell";
import { RoleGate } from "@/components/app/role-gate";
import type { SessionUser } from "@/lib/auth/roles";

const { pathname } = vi.hoisted(() => ({ pathname: vi.fn(() => "/app") }));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const cr: SessionUser = {
  id: "test-cr",
  displayName: "Test CR",
  email: "cr@test.local",
  role: "CR",
};

const admin: SessionUser = {
  ...cr,
  id: "test-admin",
  displayName: "Test Admin",
  email: "admin@test.local",
  role: "ADMIN",
};

describe("AppShell", () => {
  it("shows CR destinations and hides admin destinations", () => {
    render(
      <AppShell session={cr}>
        <p>Workspace</p>
      </AppShell>,
    );
    expect(screen.getAllByRole("link", { name: "Report issue" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: "Users" })).not.toBeInTheDocument();
    expect(screen.getByText("Workspace")).toBeInTheDocument();
  });

  it("shows admin destinations", () => {
    render(
      <AppShell session={admin}>
        <p>Admin workspace</p>
      </AppShell>,
    );
    expect(screen.getAllByRole("link", { name: "Users" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: "Report issue" })).not.toBeInTheDocument();
  });

  it("collapses the sidebar to an accessible icon rail and restores labels when expanded", () => {
    render(<AppShell session={admin}><p>Admin workspace</p></AppShell>);

    const toggle = screen.getByRole("button", { name: "Collapse sidebar" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-expanded", "false");
    const usersLink = screen.getByRole("link", { name: "Users" });
    expect(usersLink).toHaveAttribute("title", "Users");
    expect(screen.getByText("Users")).toHaveClass("sr-only");
    expect(screen.getByText("Admin workspace")).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Users")).not.toHaveClass("sr-only");
  });
});

describe("RoleGate", () => {
  beforeEach(() => {
    pathname.mockReturnValue("/app");
  });
  it("blocks a CR from an admin path", () => {
    pathname.mockReturnValue("/app/users");
    render(
      <RoleGate role="CR">
        <p>Users table</p>
      </RoleGate>,
    );
    expect(screen.getByText("Not authorized")).toBeInTheDocument();
    expect(screen.queryByText("Users table")).not.toBeInTheDocument();
  });

    it("allows a matching role", () => {
    pathname.mockReturnValue("/app/tickets");
    render(
      <RoleGate role="CR">
        <p>Tickets table</p>
      </RoleGate>,
    );
    expect(screen.getByText("Tickets table")).toBeInTheDocument();
  });

  it("allows ticket details under the tickets destination", () => {
    pathname.mockReturnValue("/app/tickets/42");
    render(
      <RoleGate role="CR">
        <p>Ticket details</p>
      </RoleGate>,
    );
    expect(screen.getByText("Ticket details")).toBeInTheDocument();
  });
});
