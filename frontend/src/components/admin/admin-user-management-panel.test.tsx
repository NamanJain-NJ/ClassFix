import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminUserManagementPanel } from "@/components/admin/admin-user-management-panel";
import type { UserDetailRecord } from "@/lib/admin/types";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  ensureCsrfCookie: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/notify", () => ({
  notify: vi.fn(),
}));

import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/notify";

const mockUsers: UserDetailRecord[] = [
  {
    id: "1",
    displayName: "Admin Alice",
    email: "alice@kiet.edu",
    role: "ADMIN",
    status: "ACTIVE",
    assignedClassroomCodes: [],
    activeTicketCount: 0,
    createdAt: "2026-09-01T08:00:00Z",
  },
  {
    id: "2",
    displayName: "CR Charlie",
    email: "charlie@kiet.edu",
    role: "CR",
    status: "ACTIVE",
    assignedClassroomCodes: ["205", "206"],
    activeTicketCount: 0,
    createdAt: "2026-09-05T09:00:00Z",
  },
  {
    id: "3",
    displayName: "Worker Bob",
    email: "bob@kiet.edu",
    role: "MAINTENANCE_WORKER",
    status: "ACTIVE",
    assignedClassroomCodes: [],
    activeTicketCount: 3,
    createdAt: "2026-09-10T10:00:00Z",
  },
  {
    id: "4",
    displayName: "Former Dave",
    email: "dave@kiet.edu",
    role: "CR",
    status: "DISABLED",
    assignedClassroomCodes: [],
    activeTicketCount: 0,
    createdAt: "2026-09-12T11:00:00Z",
  },
];

describe("AdminUserManagementPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows leaders and class representatives in Users and leaves technicians in Workers", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      json: async () => [...mockUsers, {
        ...mockUsers[2],
        id: "5",
        displayName: "Campus Coordinator",
        email: "maintenance.coordinator@classfix.local",
        maintenanceCoordinator: true,
      }],
    } as Response);

    render(<AdminUserManagementPanel currentUserId="1" />);

    expect(await screen.findByText("Admin Alice")).toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByText("CR Charlie")).toBeInTheDocument();
    expect(screen.getByText("Room 205")).toBeInTheDocument();
    expect(screen.queryByText("Worker Bob")).not.toBeInTheDocument();

    const coordinator = screen.getByTestId("user-row-5");
    expect(within(coordinator).getByText("Maintenance Coordinator")).toBeInTheDocument();
    expect(within(coordinator).getByText("maintenance.coordinator@classfix.local")).toBeInTheDocument();
    expect(within(coordinator).getByRole("button", { name: "Edit" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Coordinators" }));
    expect(screen.getByText("Campus Coordinator")).toBeInTheDocument();
    expect(screen.queryByText("CR Charlie")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Class Reps \(CR\)/i }));
    expect(screen.getByText("CR Charlie")).toBeInTheDocument();
    expect(screen.queryByText("Campus Coordinator")).not.toBeInTheDocument();
  });

  it("handles user creation form submission", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockUsers,
      } as Response) // initial load
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: "5", displayName: "New CR", email: "newcr@kiet.edu", role: "CR", status: "ACTIVE", assignedClassroomCodes: [], activeTicketCount: 0, createdAt: "2026-09-22T12:00:00Z" }),
      } as Response) // create response
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [...mockUsers, { id: "5", displayName: "New CR", email: "newcr@kiet.edu", role: "CR", status: "ACTIVE", assignedClassroomCodes: [], activeTicketCount: 0, createdAt: "2026-09-22T12:00:00Z" }],
      } as Response); // reload

    render(<AdminUserManagementPanel currentUserId="1" />);

    await waitFor(() => {
      expect(screen.getByText("Admin Alice")).toBeDefined();
    });

    // Open create user modal
    const createBtn = screen.getByRole("button", { name: /Create User/i });
    fireEvent.click(createBtn);

    expect(screen.getByText("Create New Campus User")).toBeDefined();
    expect(screen.queryByRole("option", { name: "Maintenance Worker" })).not.toBeInTheDocument();

    // Fill form
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: "New CR" } });
    fireEvent.change(screen.getByLabelText(/Campus Email Address/i), { target: { value: "newcr@kiet.edu" } });
    fireEvent.change(screen.getByLabelText(/Initial Password/i), { target: { value: "SecurePass123" } });

    // Submit form
    const submitBtn = screen.getByRole("button", { name: "Create Account" });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "User account created successfully.",
          tone: "success",
        })
      );
    });
  });

  it("handles password reset submission", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockUsers,
      } as Response) // initial load
      .mockResolvedValueOnce({
        ok: true,
        status: 204,
      } as Response); // password reset

    render(<AdminUserManagementPanel currentUserId="1" />);

    await waitFor(() => {
      expect(screen.getByText("CR Charlie")).toBeDefined();
    });

    // Find row for CR Charlie and click Reset
    const charlieRow = screen.getByTestId("user-row-2");
    const resetBtn = charlieRow.querySelector("button[title='Reset Password']")!;
    fireEvent.click(resetBtn);

    expect(screen.getAllByText("Reset Password").length).toBeGreaterThan(0);

    // Fill new password
    fireEvent.change(screen.getByLabelText(/New Password/i), { target: { value: "NewSecureKey1" } });

    const submitResetBtn = screen.getByRole("button", { name: "Reset Password" });
    fireEvent.click(submitResetBtn);

    await waitFor(() => {
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Password reset successfully for CR Charlie.",
          tone: "success",
        })
      );
    });
  });
});
