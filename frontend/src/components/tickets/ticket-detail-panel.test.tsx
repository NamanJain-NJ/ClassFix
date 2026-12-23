import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { TicketDetailPanel } from "@/components/tickets/ticket-detail-panel";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  ensureCsrfCookie: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/notify", () => ({
  notify: vi.fn(),
}));

import { apiFetch } from "@/lib/api";

const mockTicket = {
  id: "501",
  classroomId: "101",
  classroomCode: "205",
  classroomLabel: "Classroom 205",
  departmentName: "School of Computer Applications",
  programName: "MCA",
  yearLabel: "First Year",
  sectionName: "A",
  category: "AC",
  priority: "HIGH",
  channel: "STANDARD",
  status: "IN_PROGRESS",
  description: "AC unit is not cooling properly and leaking water",
  assetId: "201",
  assetIdentifier: "AC-205-01",
  assetType: "Air Conditioner",
  assignedWorkerId: "3",
  assignedWorkerName: "Ramesh Sharma",
  assignedWorker: {
    id: "3",
    name: "Ramesh Sharma",
    profession: "AC / HVAC Technician",
    assignedAt: "2026-09-22T10:30:00Z",
  },
  createdAt: "2026-09-22T10:00:00Z",
  updatedAt: "2026-09-22T11:00:00Z",
  events: [
    {
      id: "1",
      fromStatus: null,
      toStatus: "SUBMITTED",
      actorName: "CR Student",
      actorRole: "CR",
      note: "Report submitted",
      createdAt: "2026-09-22T10:00:00Z",
    },
    {
      id: "2",
      fromStatus: "SUBMITTED",
      toStatus: "ASSIGNED",
      actorName: "Admin User",
      actorRole: "ADMIN",
      note: "Assigned to Ramesh Sharma",
      createdAt: "2026-09-22T10:30:00Z",
    },
    {
      id: "3",
      fromStatus: "ASSIGNED",
      toStatus: "IN_PROGRESS",
      actorName: "Ramesh Sharma",
      actorRole: "MAINTENANCE_WORKER",
      note: "Commenced refrigerant check",
      createdAt: "2026-09-22T11:00:00Z",
    },
  ],
  attachments: [],
};

const mockAllowedTransitions = [
  {
    targetStatus: "AWAITING_PARTS",
    label: "Hold for Parts",
    requiresNote: true,
    notePrompt: "Specify required parts or materials...",
    tone: "warning",
  },
  {
    targetStatus: "RESOLVED",
    label: "Mark Resolved",
    requiresNote: true,
    notePrompt: "Describe the fix performed...",
    tone: "primary",
  },
  {
    targetStatus: "ESCALATED",
    label: "Escalate Issue",
    requiresNote: true,
    notePrompt: "Reason for escalation...",
    tone: "destructive",
  },
];

describe("TicketDetailPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders ticket details, status badge, assignee, and history timeline", async () => {
    vi.mocked(apiFetch).mockImplementation(async (url) => {
      if (url === "/api/tickets/501") {
        return { ok: true, status: 200, json: async () => mockTicket } as Response;
      }
      if (url === "/api/tickets/501/allowed-transitions") {
        return { ok: true, status: 200, json: async () => mockAllowedTransitions } as Response;
      }
      return { ok: false, status: 404 } as Response;
    });

    render(<TicketDetailPanel ticketId="501" />);

    // Header and room
    expect(await screen.findByText(/Ticket #501/i)).toBeInTheDocument();
    expect(screen.getByText(/Classroom 205/i)).toBeInTheDocument();
    expect(screen.getByText(/AC unit is not cooling/i)).toBeInTheDocument();

    // Assignee
    expect(screen.getByRole("heading", { name: "Assigned Maintenance Worker" })).toBeInTheDocument();
    expect(screen.getByText("AC / HVAC Technician")).toBeInTheDocument();
    expect(screen.getByText("Assigned on")).toBeInTheDocument();

    // Available actions
    expect(screen.getByText(/Available Workflow Actions/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Hold for Parts/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Mark Resolved/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Escalate Issue/i })).toBeInTheDocument();

    // History
    expect(screen.getByText(/Status History & Audit Trail/i)).toBeInTheDocument();
    expect(screen.getByText(/Commenced refrigerant check/i)).toBeInTheDocument();
    expect(screen.getByText(/Class Representative/i)).toBeInTheDocument();
  });

  it("accepts a notified assignment from ticket details", async () => {
    const acceptance = {
      targetStatus: "IN_PROGRESS", label: "Start Work", requiresNote: false, notePrompt: null, tone: "primary",
    };
    vi.mocked(apiFetch).mockImplementation(async (path) => {
      if (path === "/api/tickets/501") return Response.json({ ...mockTicket, status: "ASSIGNED" });
      if (path === "/api/tickets/501/allowed-transitions") return Response.json([acceptance]);
      if (path === "/api/tickets/501/transitions") return Response.json(mockTicket);
      return new Response(null, { status: 404 });
    });

    render(<TicketDetailPanel ticketId="501" isWorker />);
    fireEvent.click(await screen.findByRole("button", { name: "Accept & start work" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Accept & start work" }));
    await waitFor(() => expect(screen.queryByText("Awaiting worker acceptance")).not.toBeInTheDocument());
    expect(apiFetch).toHaveBeenCalledWith("/api/tickets/501/transitions", {
      method: "POST",
      body: JSON.stringify({ targetStatus: "IN_PROGRESS" }),
    });
  });

  it("opens modal and submits transition with mandatory note", async () => {
    vi.mocked(apiFetch).mockImplementation(async (url, init) => {
      if (url === "/api/tickets/501") {
        return { ok: true, status: 200, json: async () => mockTicket } as Response;
      }
      if (url === "/api/tickets/501/allowed-transitions") {
        return { ok: true, status: 200, json: async () => mockAllowedTransitions } as Response;
      }
      if (url === "/api/tickets/501/transitions" && init?.method === "POST") {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ...mockTicket,
            status: "AWAITING_PARTS",
          }),
        } as Response;
      }
      return { ok: false, status: 404 } as Response;
    });

    render(<TicketDetailPanel ticketId="501" />);

    const holdBtn = await screen.findByRole("button", { name: /Hold for Parts/i });
    fireEvent.click(holdBtn);

    // Note prompt dialog appears
    const textarea = screen.getByLabelText(/Action Note/i);
    expect(textarea).toBeInTheDocument();

    fireEvent.change(textarea, { target: { value: "Waiting for compressor valve delivery" } });

    const confirmBtns = screen.getAllByRole("button", { name: /Hold for Parts/i });
    // Click the dialog confirm button
    fireEvent.click(confirmBtns[confirmBtns.length - 1]);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        "/api/tickets/501/transitions",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            targetStatus: "AWAITING_PARTS",
            note: "Waiting for compressor valve delivery",
          }),
        }),
      );
    });
  });
});

