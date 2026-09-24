import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminTicketsPanel } from "@/components/admin/admin-tickets-panel";
import type { UserDetailRecord } from "@/lib/admin/types";
import type { TicketRecord } from "@/lib/tickets/types";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  ensureCsrfCookie: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/notify", () => ({
  notify: vi.fn(),
}));

import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/notify";

const mockTickets: TicketRecord[] = [
  {
    id: "101",
    classroomId: "1",
    classroomCode: "205",
    classroomLabel: "Room 205",
    departmentName: "Computer Applications",
    programName: "MCA",
    yearLabel: "First Year",
    sectionName: "A",
    category: "AC",
    priority: "HIGH",
    channel: "STANDARD",
    status: "SUBMITTED",
    description: "AC not cooling",
    assetId: "1",
    assetIdentifier: "AC-205-1",
    assetType: "Air Conditioner",
    assignedWorkerId: null,
    assignedWorkerName: null,
    createdAt: "2026-09-22T10:00:00Z",
    updatedAt: "2026-09-22T10:00:00Z",
    events: [],
    attachments: [],
  },
  {
    id: "102",
    classroomId: "2",
    classroomCode: "301",
    classroomLabel: "Room 301",
    departmentName: "Computer Applications",
    programName: "MCA",
    yearLabel: "Second Year",
    sectionName: "B",
    category: "Projector",
    priority: "MEDIUM",
    channel: "STANDARD",
    status: "ASSIGNED",
    description: "Projector lamp flickering",
    assetId: "2",
    assetIdentifier: "PRJ-301-1",
    assetType: "Projector",
    assignedWorkerId: "5",
    assignedWorkerName: "Worker Dan",
    createdAt: "2026-09-22T09:00:00Z",
    updatedAt: "2026-09-22T09:30:00Z",
    events: [],
    attachments: [],
  },
];

const mockWorkers: UserDetailRecord[] = [
  {
    id: "5",
    displayName: "Worker Dan",
    email: "dan@kiet.edu",
    role: "MAINTENANCE_WORKER",
    status: "ACTIVE",
    assignedClassroomCodes: [],
    activeTicketCount: 1,
    createdAt: "2026-09-01T00:00:00Z",
  },
  {
    id: "6",
    displayName: "Worker Emma",
    email: "emma@kiet.edu",
    role: "MAINTENANCE_WORKER",
    status: "ACTIVE",
    assignedClassroomCodes: [],
    activeTicketCount: 0,
    createdAt: "2026-09-02T00:00:00Z",
  },
];

describe("AdminTicketsPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders campus tickets and assigned technician details", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockTickets,
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockWorkers,
      } as Response);

    render(<AdminTicketsPanel />);

    await waitFor(() => {
      expect(screen.getByText("#101")).toBeDefined();
      expect(screen.getByText("#102")).toBeDefined();
    });

    expect(screen.getByText("AC not cooling")).toBeDefined();
    expect(screen.getByText("Projector lamp flickering")).toBeDefined();
    expect(screen.getByText("Worker Dan")).toBeDefined();
  });

  it("assigns worker to an unassigned ticket", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockTickets,
      } as Response) // initial tickets
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockWorkers,
      } as Response) // workers
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...mockTickets[0], status: "ASSIGNED", assignedWorkerId: "6", assignedWorkerName: "Worker Emma" }),
      } as Response) // transition
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ ...mockTickets[0], status: "ASSIGNED", assignedWorkerId: "6", assignedWorkerName: "Worker Emma" }, mockTickets[1]],
      } as Response) // reload tickets
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockWorkers,
      } as Response); // reload workers

    render(<AdminTicketsPanel />);

    await waitFor(() => {
      expect(screen.getByText("#101")).toBeDefined();
    });

    // Ticket 101 has "Assign" button
    const ticket101Row = screen.getByTestId("ticket-row-101");
    const assignBtn = ticket101Row.querySelector("button")!;
    fireEvent.click(assignBtn);

    // Modal opens
    expect(screen.getByText("Dispatch Maintenance Technician")).toBeDefined();

    // Select Emma
    const select = screen.getByLabelText(/Maintenance Worker/i);
    fireEvent.change(select, { target: { value: "6" } });

    // Submit assignment
    const submitBtn = screen.getByRole("button", { name: "Assign Worker" });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({
          title: expect.stringContaining("assigned successfully"),
          tone: "success",
        })
      );
    });
  });
});

