import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { AdminUserManagementPanel } from "@/components/admin/admin-user-management-panel";
import { apiFetch } from "@/lib/api";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn(), ensureCsrfCookie: vi.fn() }));

it("opens an assigned worker from a ticket and supports dedicated directory actions", async () => {
  vi.mocked(apiFetch).mockImplementation(async (path) => {
    if (path === "/api/admin/users?role=MAINTENANCE_WORKER") {
      return Response.json([
        {
          id: "12",
          displayName: "Test Technician",
          email: "technician@example.test",
          role: "MAINTENANCE_WORKER",
          status: "ACTIVE",
          assignedClassroomCodes: [],
          profession: "Electrician",
          employeeId: "MW-12",
          contactNumber: "555-0100",
          maintenanceUnit: "Facilities",
          workerAvailability: "BUSY",
          activeTicketCount: 1,
        },
      ]);
    }
    if (path === "/api/admin/users/12/assigned-tickets") {
      return Response.json([
        { id: "45", classroomCode: "207", category: "Fan", status: "ASSIGNED" },
      ]);
    }
    return new Response(null, { status: 404 });
  });

  render(<AdminUserManagementPanel workerDirectory initialWorkerId="12" />);
  const dialog = await screen.findByRole("dialog", { name: "Test Technician" });
  expect(
    await within(dialog).findByRole("link", { name: "#45 · Room 207 · Fan" }),
  ).toHaveAttribute("href", "/app/tickets/45");
  fireEvent.keyDown(dialog, { key: "Escape" });

  const directory = screen.getByTestId("worker-directory");
  expect(
    within(directory).getByRole("columnheader", { name: "Profession" }),
  ).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Filter by availability"), {
    target: { value: "AVAILABLE" },
  });
  expect(screen.getByText("No workers match your filters.")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Filter by availability"), {
    target: { value: "BUSY" },
  });
  expect(within(directory).getByText("Test Technician")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Add Worker" }));
  const create = await screen.findByRole("dialog", { name: "Add Maintenance Worker" });
  expect(within(create).getByLabelText("Profession")).toBeInTheDocument();
  expect(within(create).queryByLabelText("Account Role")).not.toBeInTheDocument();
});
