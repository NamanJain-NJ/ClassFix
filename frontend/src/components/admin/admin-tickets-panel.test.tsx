import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminTicketsPanel } from "@/components/admin/admin-tickets-panel";
import type { TicketRecord } from "@/lib/tickets/types";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  ensureCsrfCookie: vi.fn().mockResolvedValue(undefined),
}));

import { apiFetch } from "@/lib/api";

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

describe("AdminTicketsPanel", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("renders campus tickets and assigned technician details", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockTickets,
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

  it("refreshes the campus ticket list while the page is visible", async () => {
    vi.useFakeTimers();
    vi.mocked(apiFetch)
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json(mockTickets));
    const view = render(<AdminTicketsPanel />);
    try {
      await act(async () => {});
      expect(screen.queryByTestId("ticket-row-101")).not.toBeInTheDocument();

      await act(async () => vi.advanceTimersByTimeAsync(10_000));
      expect(screen.getByTestId("ticket-row-101")).toBeInTheDocument();
    } finally {
      view.unmount();
      vi.useRealTimers();
    }
  });

  it("tracks tickets awaiting CR verification without exposing dispatch actions", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(
      Response.json([
        ...mockTickets,
        { ...mockTickets[1], id: "103", status: "VERIFICATION_PENDING" },
      ]),
    );
    render(<AdminTicketsPanel />);

    await screen.findByText("#101");
    expect(screen.queryByRole("button", { name: /assign/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Awaiting CR verification" }));

    expect(screen.getByRole("link", { name: "Track ticket" })).toHaveAttribute(
      "href",
      "/app/tickets/103",
    );
    expect(screen.queryByText("#101")).not.toBeInTheDocument();
    expect(screen.queryByText("#102")).not.toBeInTheDocument();
  });
});
