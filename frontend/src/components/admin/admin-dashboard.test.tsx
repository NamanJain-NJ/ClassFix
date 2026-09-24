import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import type { AdminOverviewData } from "@/lib/admin/types";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  ensureCsrfCookie: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/notify", () => ({
  notify: vi.fn(),
}));

import { apiFetch } from "@/lib/api";

const mockOverviewData: AdminOverviewData = {
  totalUsers: 25,
  activeUsers: 23,
  disabledUsers: 2,
  totalClassrooms: 12,
  totalActiveAssets: 48,
  totalRetiredAssets: 4,
  ticketsByStatus: {
    SUBMITTED: 3,
    UNDER_REVIEW: 2,
    APPROVED: 1,
    ASSIGNED: 4,
    IN_PROGRESS: 5,
    AWAITING_PARTS: 1,
    RESOLVED: 8,
    CLOSED: 14,
    ESCALATED: 1,
  },
  recentAudits: [
    {
      id: 1,
      actorId: 1,
      actorName: "Principal Admin",
      actorRole: "ADMIN",
      action: "USER_CREATED",
      entityType: "user",
      entityId: "12",
      ipAddress: "127.0.0.1",
      createdAt: "2026-09-22T12:00:00Z",
    },
    {
      id: 2,
      actorId: 1,
      actorName: "Principal Admin",
      actorRole: "ADMIN",
      action: "QR_ROTATED",
      entityType: "classroom",
      entityId: "5",
      ipAddress: "127.0.0.1",
      createdAt: "2026-09-22T11:30:00Z",
    },
  ],
  recentTickets: [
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
      description: "AC leaking water",
      assetId: "1",
      assetIdentifier: "AC-205-1",
      assetType: "Air Conditioner",
      assignedWorkerId: null,
      assignedWorkerName: null,
      createdAt: "2026-09-22T11:00:00Z",
      updatedAt: "2026-09-22T11:00:00Z",
      events: [],
      attachments: [],
    },
  ],
};

describe("AdminDashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders system telemetry metrics and lifecycle overview", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockOverviewData,
    } as Response);

    render(<AdminDashboard />);

    // Shows loading state initially
    expect(screen.getByText(/Loading admin operations dashboard/i)).toBeDefined();

    // Await overview loaded
    await waitFor(() => {
      expect(screen.getByText("Campus Accounts")).toBeDefined();
    });

    expect(screen.getByText("25")).toBeDefined();
    expect(screen.getByText(/23 active/i)).toBeDefined();
    expect(screen.getByText(/2 disabled/i)).toBeDefined();

    expect(screen.getByText("Classrooms")).toBeDefined();
    expect(screen.getByText("12")).toBeDefined();

    expect(screen.getByText("Classroom Assets")).toBeDefined();
    expect(screen.getByText("52")).toBeDefined(); // 48 active + 4 retired

    // Ticket Lifecycle breakdown
    expect(screen.getByText("Ticket Lifecycle Distribution")).toBeDefined();
    expect(screen.getAllByText("Submitted").length).toBeGreaterThan(0);

    // Quick links
    expect(screen.getByText("User Management")).toBeDefined();
    expect(screen.getByText("Classrooms & Sections")).toBeDefined();
    expect(screen.getByText("Asset Inventory")).toBeDefined();
    expect(screen.getByText("Security Audit Log")).toBeDefined();

    // Recent items
    expect(screen.getByText("AC leaking water")).toBeDefined();
    expect(screen.getByText("User Created")).toBeDefined();
  });

  it("renders error state when overview endpoint fails", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: false,
      status: 500,
    } as Response);

    render(<AdminDashboard />);

    await waitFor(() => {
      expect(screen.getByText(/Failed to load administration overview/i)).toBeDefined();
    });
  });
});
