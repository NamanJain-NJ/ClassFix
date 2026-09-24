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

  it("renders loading state initially and then shows metric cards and active work orders", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockDashboardData,
    } as Response);

    render(<WorkerDashboard />);

    expect(screen.getByText("Loading maintenance task queues and dashboard...")).toBeDefined();

    await waitFor(() => {
      expect(screen.getByText("Your Assigned Work Orders")).toBeDefined();
    });

    // Check summary cards
    expect(screen.getByText("Active Work")).toBeDefined();
    expect(screen.getByText("QuickFix")).toBeDefined();
    expect(screen.getByText("On Hold")).toBeDefined();
    expect(screen.getByText("Claimable")).toBeDefined();
    expect(screen.getByText("Resolved")).toBeDefined();

    // Check ticket content
    expect(screen.getByText("Air conditioner leaking water on row 2")).toBeDefined();
    expect(screen.getByText("Ceiling fan speed regulator unresponsive")).toBeDefined();
    expect(screen.getByText("AC-205-1")).toBeDefined();
  });

  it("switches tabs and displays available to claim tickets with Claim button", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockDashboardData,
    } as Response);

    render(<WorkerDashboard />);

    await waitFor(() => {
      expect(screen.getByText("Your Assigned Work Orders")).toBeDefined();
    });

    // Click Available to Claim tab
    const claimTab = screen.getByRole("button", { name: /Available to Claim/i });
    fireEvent.click(claimTab);

    expect(screen.getByText("Open Tickets Available to Claim")).toBeDefined();
    expect(screen.getByText("Table switch socket sparking")).toBeDefined();
    expect(screen.getByRole("button", { name: /Claim Ticket/i })).toBeDefined();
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

    render(<WorkerDashboard />);

    await waitFor(() => {
      expect(screen.getByText("Your Assigned Work Orders")).toBeDefined();
    });

    fireEvent.click(screen.getByRole("button", { name: /Available to Claim/i }));

    const claimButton = screen.getByRole("button", { name: /Claim Ticket/i });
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

    render(<WorkerDashboard />);

    await waitFor(() => {
      expect(screen.getByText("Your Assigned Work Orders")).toBeDefined();
    });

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

