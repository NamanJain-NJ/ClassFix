import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { AdminAnalyticsPanel } from "@/components/admin/admin-analytics-panel";
import { apiFetch } from "@/lib/api";
import type { TicketRecord } from "@/lib/tickets/types";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));

const ticket: TicketRecord = {
  id: "41",
  classroomId: "1",
  classroomCode: "205",
  classroomLabel: "Room 205",
  category: "PROJECTOR",
  priority: "HIGH",
  channel: "QUICKFIX",
  status: "VERIFICATION_PENDING",
  description: "Projector lamp replaced",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  events: [],
};

it("refreshes the dashboard with current records and filters by the report date", async () => {
  vi.useFakeTimers();
  const oldTicket = { ...ticket, id: "40", status: "CLOSED", createdAt: "2024-01-01T10:00:00Z" };
  vi.mocked(apiFetch)
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(Response.json([ticket, oldTicket]))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  const view = render(<AdminAnalyticsPanel />);

  try {
    await act(async () => {});
    expect(screen.getByText("No tickets in this period")).toBeInTheDocument();

    await act(async () => vi.advanceTimersByTimeAsync(20_000));
    const totals = within(screen.getByLabelText("Ticket totals"));
    expect(totals.getByText("Reported tickets").nextElementSibling).toHaveTextContent("2");
    expect(totals.getByText("Awaiting review or verification").nextElementSibling).toHaveTextContent("1");
    expect(screen.getByRole("link", { name: /#41 · Room 205 · Projector/ })).toHaveAttribute("href", "/app/tickets/41");

    fireEvent.change(screen.getByRole("combobox", { name: "Reported in" }), { target: { value: "7" } });
    expect(totals.getByText("Reported tickets").nextElementSibling).toHaveTextContent("1");
    expect(screen.queryByRole("link", { name: /#40/ })).not.toBeInTheDocument();

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Refresh" })));
    expect(screen.getByText(/Showing the last successful update/)).toBeInTheDocument();
    expect(totals.getByText("Reported tickets").nextElementSibling).toHaveTextContent("1");
  } finally {
    view.unmount();
    vi.useRealTimers();
    vi.mocked(apiFetch).mockReset();
  }
});
