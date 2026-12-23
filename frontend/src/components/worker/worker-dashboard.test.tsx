import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { WorkerDashboard } from "@/components/worker/worker-dashboard";
import type { WorkerDashboardData } from "@/lib/worker/types";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  ensureCsrfCookie: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/notify", () => ({
  notify: vi.fn(),
}));

import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/notify";

const mockDashboardData: WorkerDashboardData = {
  profession: "Electrician",
  summary: {
    assigned: 1,
    inProgress: 1,
    awaitingParts: 1,
    escalated: 0,
    resolved: 2,
    quickFixCount: 1,
    availableToClaim: 2,
  },
  assignedTickets: [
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
      status: "ASSIGNED",
      description: "Air conditioner leaking water on row 2",
      assetId: "1",
      assetIdentifier: "AC-205-1",
      assetType: "Air Conditioner",
      assignedWorkerId: "10",
      assignedWorkerName: "Worker Bob",
      createdAt: "2026-09-22T10:00:00Z",
      updatedAt: "2026-09-22T10:00:00Z",
      events: [],
      attachments: [],
    },
    {
      id: "102",
      classroomId: "1",
      classroomCode: "205",
      classroomLabel: "Room 205",
      departmentName: "Computer Applications",
      programName: "MCA",
      yearLabel: "First Year",
      sectionName: "A",
      category: "Fan",
      priority: "MEDIUM",
      channel: "STANDARD",
      status: "IN_PROGRESS",
      description: "Ceiling fan speed regulator unresponsive",
      assetId: "2",
      assetIdentifier: "FAN-205-3",
      assetType: "Ceiling Fan",
      assignedWorkerId: "10",
      assignedWorkerName: "Worker Bob",
      createdAt: "2026-09-22T09:00:00Z",
      updatedAt: "2026-09-22T09:30:00Z",
      events: [],
      attachments: [],
    },
  ],
  quickFixTickets: [
    {
      id: "103",
      classroomId: "2",
      classroomCode: "206",
      classroomLabel: "Room 206",
      departmentName: "Computer Applications",
      programName: "MCA",
      yearLabel: "First Year",
      sectionName: "B",
      category: "Furniture",
      priority: "LOW",
      channel: "QUICKFIX",
      status: "SUBMITTED",
      description: "Loose screws on front desk",
      assetId: null,
      assetIdentifier: null,
      assetType: null,
      assignedWorkerId: null,
      assignedWorkerName: null,
      createdAt: "2026-09-22T11:00:00Z",
      updatedAt: "2026-09-22T11:00:00Z",
      events: [],
      attachments: [],
    },
  ],
  onHoldTickets: [
    {
      id: "104",
      classroomId: "1",
      classroomCode: "205",
      classroomLabel: "Room 205",
      departmentName: "Computer Applications",
      programName: "MCA",
      yearLabel: "First Year",
      sectionName: "A",
      category: "Smart Board",
      priority: "HIGH",
      channel: "STANDARD",
      status: "AWAITING_PARTS",
      description: "HDMI port replacement needed",
      assetId: "5",
      assetIdentifier: "SB-205-1",
      assetType: "Smart Board",
      assignedWorkerId: "10",
      assignedWorkerName: "Worker Bob",
      createdAt: "2026-09-21T10:00:00Z",
      updatedAt: "2026-09-21T14:00:00Z",
      events: [],
      attachments: [],
    },
  ],
  availableToClaim: [
    {
      id: "105",
      classroomId: "1",
      classroomCode: "205",
      classroomLabel: "Room 205",
      departmentName: "Computer Applications",
      programName: "MCA",
      yearLabel: "First Year",
      sectionName: "A",
      category: "Electrical",
      priority: "HIGH",
      channel: "STANDARD",
      status: "APPROVED",
      description: "Table switch socket sparking",
      assetId: null,
      assetIdentifier: null,
      assetType: null,
      assignedWorkerId: null,
      assignedWorkerName: null,
      createdAt: "2026-09-22T08:00:00Z",
      updatedAt: "2026-09-22T08:30:00Z",
      events: [],
      attachments: [],
    },
  ],
  recentHistory: [
    {
      id: "100",
      classroomId: "1",
      classroomCode: "205",
      classroomLabel: "Room 205",
      departmentName: "Computer Applications",
      programName: "MCA",
      yearLabel: "First Year",
      sectionName: "A",
      category: "Light",
      priority: "MEDIUM",
      channel: "STANDARD",
      status: "RESOLVED",
      description: "LED tube flickering",
      assetId: null,
      assetIdentifier: null,
      assetType: null,
      assignedWorkerId: "10",
      assignedWorkerName: "Worker Bob",
      createdAt: "2026-09-20T08:00:00Z",
      updatedAt: "2026-09-20T10:00:00Z",
      events: [],
      attachments: [],
    },
  ],
};

describe("WorkerDashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a workload overview with links to distinct modules", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(Response.json(mockDashboardData));
    render(<WorkerDashboard view="overview" />);

    expect(await screen.findByRole("heading", { name: "Next repairs" })).toBeInTheDocument();
    expect(screen.getByText(/Profession · Electrician/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /On hold/ })).toHaveAttribute("href", "/app/oversight?queue=on_hold");
    expect(screen.getByRole("link", { name: /Resolved/ })).toHaveAttribute("href", "/app/repair-tickets?view=history");
    expect(screen.queryByRole("button", { name: /Mark Resolved|Claim ticket/i })).not.toBeInTheDocument();
  });

  it("searches claimable tickets, suggests profession matches, and opens repair history", async () => {
    const unrelated = { ...mockDashboardData.availableToClaim[0], id: "106", category: "Furniture", description: "Desk needs repair" };
    vi.mocked(apiFetch).mockResolvedValueOnce(Response.json({
      ...mockDashboardData, availableToClaim: [unrelated, ...mockDashboardData.availableToClaim],
    }));
    render(<WorkerDashboard view="tickets" />);

    expect(await screen.findByRole("heading", { name: "Open tickets available to claim" })).toBeInTheDocument();
    expect(screen.getByText("Profession match")).toBeInTheDocument();
    expect(screen.getByText("Desk needs repair")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: /Matches my profession/i }));
    expect(screen.queryByText("Desk needs repair")).not.toBeInTheDocument();
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "missing" } });
    expect(screen.getByText("No matching tickets")).toBeInTheDocument();
    fireEvent.change(search, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Recent history/i }));
    expect(screen.getByText("LED tube flickering")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Claim ticket/i })).not.toBeInTheDocument();
  });

  it("handles claiming a ticket successfully and refreshes the dashboard", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockDashboardData,
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: "105", status: "ASSIGNED" }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ...mockDashboardData,
          availableToClaim: [],
        }),
      } as Response);

    render(<WorkerDashboard view="tickets" />);

    const claimButton = await screen.findByRole("button", { name: /Claim Ticket/i });
    fireEvent.click(claimButton);

    await waitFor(() => {
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Ticket Claimed",
          tone: "success",
        }),
      );
    });
  });

  it("opens transition modal and validates required notes when marking resolved", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockDashboardData,
    } as Response);

    render(<WorkerDashboard view="assigned" />);

    await waitFor(() => {
      expect(screen.getByText("Your assigned work orders")).toBeDefined();
    });

    expect(screen.queryByRole("button", { name: /Available to claim|Recent history/i })).not.toBeInTheDocument();

    // Ticket 102 is IN_PROGRESS, so "Mark Resolved" button is visible
    const resolveButton = screen.getByRole("button", { name: /Mark Resolved/i });
    fireEvent.click(resolveButton);

    // Modal opens
    await waitFor(() => {
      expect(screen.getByText("Repair Notes / Reason")).toBeDefined();
    });

    // Attempt confirm without note
    const confirmButtons = screen.getAllByRole("button", { name: /Mark Resolved/i });
    const modalConfirmButton = confirmButtons[confirmButtons.length - 1];
    fireEvent.click(modalConfirmButton);

    expect(screen.getByText("Please enter a note explaining this update.")).toBeDefined();
  });
});

