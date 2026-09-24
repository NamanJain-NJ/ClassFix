import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { QuickFixPanel } from "@/components/quickfix/quickfix-panel";
import type { QuickFixRequestRecord } from "@/lib/quickfix/types";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  ensureCsrfCookie: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/notify", () => ({
  notify: vi.fn(),
}));

import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/notify";

const mockRequests: QuickFixRequestRecord[] = [
  {
    id: 1,
    ticketId: "101",
    ticketCategory: "PROJECTOR",
    classroomCode: "201",
    classroomLabel: "Room 201",
    issueDescription: "Projector cable loose and flickering",
    priority: "HIGH",
    status: "REQUESTED",
    requestedById: 10,
    requestedByName: "Aarav Sharma",
    requestedAt: "2026-09-22T10:00:00Z",
    reviewedById: null,
    reviewedByName: null,
    reviewedAt: null,
    reviewReason: null,
    assignedWorkerId: null,
    assignedWorkerName: null,
    assignedAt: null,
    resolvedAt: null,
    resolutionNote: null,
    verifiedById: null,
    verifiedByName: null,
    verifiedAt: null,
    verificationNote: null,
    events: [
      {
        id: 1,
        fromStatus: null,
        toStatus: "REQUESTED",
        actorName: "Aarav Sharma",
        actorRole: "CR",
        note: "Submitted QuickFix request",
        createdAt: "2026-09-22T10:00:00Z",
      },
    ],
  },
  {
    id: 2,
    ticketId: "102",
    ticketCategory: "ELECTRICAL",
    classroomCode: "305",
    classroomLabel: "Room 305",
    issueDescription: "Table switch socket sparked and disconnected",
    priority: "HIGH",
    status: "RESOLVED",
    requestedById: 10,
    requestedByName: "Aarav Sharma",
    requestedAt: "2026-09-22T09:00:00Z",
    reviewedById: 20,
    reviewedByName: "Worker Bob",
    reviewedAt: "2026-09-22T09:15:00Z",
    reviewReason: "Immediate action required",
    assignedWorkerId: 20,
    assignedWorkerName: "Worker Bob",
    assignedAt: "2026-09-22T09:15:00Z",
    resolvedAt: "2026-09-22T09:45:00Z",
    resolutionNote: "Replaced 16A modular switch and tested socket voltage",
    verifiedById: null,
    verifiedByName: null,
    verifiedAt: null,
    verificationNote: null,
    events: [
      {
        id: 2,
        fromStatus: "IN_PROGRESS",
        toStatus: "RESOLVED",
        actorName: "Worker Bob",
        actorRole: "MAINTENANCE_WORKER",
        note: "Replaced 16A modular switch and tested socket voltage",
        createdAt: "2026-09-22T09:45:00Z",
      },
    ],
  },
];

describe("QuickFixPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders empty state when no requests exist for CR", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    } as Response);

    render(<QuickFixPanel userRole="CR" />);

    await waitFor(() => {
      expect(screen.getByText("No QuickFix Requests Found")).toBeInTheDocument();
    });
    expect(screen.getByText("Submit QuickFix Request")).toBeInTheDocument();
  });

  it("renders request cards with status badge for CR", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockRequests,
    } as Response);

    render(<QuickFixPanel userRole="CR" />);

    await waitFor(() => {
      expect(screen.getByText("Projector cable loose and flickering")).toBeInTheDocument();
    });

    expect(screen.getByText("Requested")).toBeInTheDocument();
    expect(screen.getByText("Resolved")).toBeInTheDocument();
    expect(screen.getByText("Confirm Fixed")).toBeInTheDocument();
    expect(screen.getByText("Still Broken")).toBeInTheDocument();
  });

  it("renders staff queue tabs and review actions for Maintenance Worker", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockRequests,
    } as Response);

    render(<QuickFixPanel userRole="MAINTENANCE_WORKER" />);

    await waitFor(() => {
      expect(screen.getByText("Review Request")).toBeInTheDocument();
    });

    expect(screen.getByText("Pending Review")).toBeInTheDocument();
    expect(screen.getByText("Ready to Start")).toBeInTheDocument();
    expect(screen.getByText("In Progress")).toBeInTheDocument();
  });

  it("opens review modal and allows accepting a request", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [mockRequests[0]],
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...mockRequests[0], status: "ACCEPTED" }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ ...mockRequests[0], status: "ACCEPTED" }],
      } as Response);

    render(<QuickFixPanel userRole="MAINTENANCE_WORKER" />);

    await waitFor(() => {
      expect(screen.getByText("Review Request")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Review Request"));

    await waitFor(() => {
      expect(screen.getByText("Review QuickFix Request #1")).toBeInTheDocument();
    });

    const confirmButton = screen.getByText("Confirm Acceptance");
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "QuickFix Accepted",
          tone: "success",
        }),
      );
    });
  });

  it("validates mandatory reason when declining a request", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      json: async () => [mockRequests[0]],
    } as Response);

    render(<QuickFixPanel userRole="MAINTENANCE_WORKER" />);

    await waitFor(() => {
      expect(screen.getByText("Review Request")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Review Request"));

    await waitFor(() => {
      expect(screen.getByText("Review QuickFix Request #1")).toBeInTheDocument();
    });

    // Switch action to Decline
    fireEvent.click(screen.getByText("Decline"));

    // Attempt to submit without reason
    fireEvent.click(screen.getByText("Confirm Decline"));

    await waitFor(() => {
      expect(screen.getByText("A reason is required to decline this request.")).toBeInTheDocument();
    });
  });

  it("allows CR to verify and confirm resolution", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [mockRequests[1]],
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...mockRequests[1], verifiedByName: "Aarav Sharma" }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ ...mockRequests[1], verifiedByName: "Aarav Sharma" }],
      } as Response);

    render(<QuickFixPanel userRole="CR" />);

    await waitFor(() => {
      expect(screen.getByText("Confirm Fixed")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Confirm Fixed"));

    await waitFor(() => {
      expect(screen.getByText("Verify QuickFix Resolution #2")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Verify & Close"));

    await waitFor(() => {
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Resolution Verified",
          tone: "success",
        }),
      );
    });
  });
});

