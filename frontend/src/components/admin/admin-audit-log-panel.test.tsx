import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminAuditLogPanel } from "@/components/admin/admin-audit-log-panel";
import type { AuditLogPage } from "@/lib/admin/types";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  ensureCsrfCookie: vi.fn().mockResolvedValue(undefined),
}));

import { apiFetch } from "@/lib/api";

const mockAuditPage: AuditLogPage = {
  content: [
    {
      id: 1,
      actorId: 10,
      actorName: "Principal Admin",
      actorRole: "ADMIN",
      action: "USER_PASSWORD_RESET",
      entityType: "user",
      entityId: "15",
      ipAddress: "192.168.1.50",
      createdAt: "2026-09-22T14:30:00Z",
    },
    {
      id: 2,
      actorId: 10,
      actorName: "Principal Admin",
      actorRole: "ADMIN",
      action: "TICKET_ASSIGNED",
      entityType: "ticket",
      entityId: "101",
      ipAddress: "192.168.1.50",
      createdAt: "2026-09-22T14:00:00Z",
    },
  ],
  totalElements: 2,
  totalPages: 1,
  number: 0,
  size: 20,
};

describe("AdminAuditLogPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders audit records with actor details and entity tags", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockAuditPage,
    } as Response);

    render(<AdminAuditLogPanel />);

    await waitFor(() => {
      expect(screen.getByText("System Audit Trail")).toBeDefined();
    });

    expect(screen.getAllByText("User Password Reset").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Ticket Assigned").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Principal Admin").length).toBeGreaterThan(0);
    expect(screen.getByText("user:15")).toBeDefined();
    expect(screen.getByText("ticket:101")).toBeDefined();
    expect(screen.getAllByText("192.168.1.50").length).toBeGreaterThan(0);
  });

  it("refetches when action filter changes", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockAuditPage,
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ...mockAuditPage,
          content: [mockAuditPage.content[0]],
          totalElements: 1,
        }),
      } as Response);

    render(<AdminAuditLogPanel />);

    await waitFor(() => {
      expect(screen.getAllByText("User Password Reset").length).toBeGreaterThan(0);
    });

    const actionSelect = screen.getByLabelText(/Filter audit logs by action/i);
    fireEvent.change(actionSelect, { target: { value: "USER_PASSWORD_RESET" } });

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        expect.stringContaining("action=USER_PASSWORD_RESET"),
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });
  });

  it("refreshes the audit trail every five seconds with the preview's list response", async () => {
    vi.useFakeTimers();
    try {
      vi.mocked(apiFetch)
        .mockResolvedValueOnce(Response.json([mockAuditPage.content[1]]))
        .mockResolvedValueOnce(Response.json(mockAuditPage.content));

      await act(async () => render(<AdminAuditLogPanel />));
      expect(screen.queryByTestId("audit-row-1")).toBeNull();
      expect(screen.getByTestId("audit-row-2")).toBeInTheDocument();

      await act(async () => vi.advanceTimersByTimeAsync(5_000));
      expect(screen.getByTestId("audit-row-1")).toBeInTheDocument();
      expect(screen.getByText("2 events recorded")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
