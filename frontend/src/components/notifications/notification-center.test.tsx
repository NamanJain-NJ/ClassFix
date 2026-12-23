import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { NotificationCenter } from "@/components/notifications/notification-center";
import type { NotificationItem } from "@/lib/notifications/types";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: vi.fn() }),
}));

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  ensureCsrfCookie: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/notify", () => ({
  notify: vi.fn(),
}));

import { apiFetch } from "@/lib/api";

const mockNotifications: NotificationItem[] = [
  {
    id: 1,
    type: "TICKET_SUBMITTED",
    title: "Ticket Submitted: #101",
    message: "A new Projector ticket was reported in Room 201.",
    ticketId: "101",
    ticketCategory: "Projector",
    classroomCode: "201",
    read: false,
    readAt: null,
    createdAt: "2026-09-24T10:00:00Z",
  },
  {
    id: 2,
    type: "TICKET_ASSIGNED",
    title: "Technician Assigned: #101",
    message: "Technician Ramesh has been assigned.",
    ticketId: "101",
    ticketCategory: "Projector",
    classroomCode: "201",
    read: true,
    readAt: "2026-09-24T10:30:00Z",
    createdAt: "2026-09-24T10:15:00Z",
  },
];

describe("NotificationCenter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (apiFetch as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      if (url.includes("/api/notifications/unread-count")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ unreadCount: 1 }),
        });
      }
      if (url.includes("/api/notifications")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockNotifications),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      });
    });
  });

  it("refreshes the bell without opening the panel when the window regains focus", async () => {
    let unreadCount = 1;
    vi.mocked(apiFetch).mockImplementation(async () =>
      Response.json({ unreadCount }),
    );

    render(<NotificationCenter />);
    expect(await screen.findByRole("button", { name: "Notifications (1 unread)" })).toBeInTheDocument();

    unreadCount = 3;
    fireEvent(window, new Event("focus"));

    expect(await screen.findByRole("button", { name: "Notifications (3 unread)" })).toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalledWith("/api/notifications");
  });

  it("renders bell trigger with unread count badge", async () => {
    render(<NotificationCenter />);

    await waitFor(() => {
      const badge = screen.getByTestId("unread-badge");
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveTextContent("1");
    });
  });

  it("opens a floating panel and closes it from the header", async () => {
    render(<NotificationCenter />);

    const trigger = screen.getByRole("button", { name: /Notifications/i });
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(screen.getByRole("dialog", { name: "Notifications" })).toBeInTheDocument();
      expect(screen.getByText("Ticket Submitted: #101")).toBeInTheDocument();
      expect(screen.getByText("Technician Assigned: #101")).toBeInTheDocument();
      expect(screen.getAllByText("201").length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole("button", { name: "Close notifications" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Notifications" })).not.toBeInTheDocument());
  });

  it("filters unread notifications when clicking Unread tab", async () => {
    render(<NotificationCenter />);

    const trigger = screen.getByRole("button", { name: /Notifications/i });
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(screen.getByText("Ticket Submitted: #101")).toBeInTheDocument();
    });

    const unreadTab = screen.getByRole("button", { name: /Unread \(1\)/i });
    fireEvent.click(unreadTab);

    expect(screen.getByText("Ticket Submitted: #101")).toBeInTheDocument();
    expect(screen.queryByText("Technician Assigned: #101")).not.toBeInTheDocument();
  });

  it("marks individual notification as read", async () => {
    (apiFetch as ReturnType<typeof vi.fn>).mockImplementation((url: string, init?: RequestInit) => {
      if (url === "/api/notifications/unread-count") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ unreadCount: 1 }),
        });
      }
      if (url === "/api/notifications") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockNotifications),
        });
      }
      if (url === "/api/notifications/1/read" && init?.method === "PATCH") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ ...mockNotifications[0], read: true }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    render(<NotificationCenter />);

    const trigger = screen.getByRole("button", { name: /Notifications/i });
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(screen.getByText("Ticket Submitted: #101")).toBeInTheDocument();
    });

    const markReadBtn = screen.getByRole("button", { name: "Mark as read" });
    fireEvent.click(markReadBtn);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith("/api/notifications/1/read", expect.objectContaining({ method: "PATCH" }));
    });
  });

  it("marks all notifications as read", async () => {
    (apiFetch as ReturnType<typeof vi.fn>).mockImplementation((url: string, init?: RequestInit) => {
      if (url === "/api/notifications/unread-count") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ unreadCount: 1 }),
        });
      }
      if (url === "/api/notifications") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockNotifications),
        });
      }
      if (url === "/api/notifications/mark-all-read" && init?.method === "POST") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ markedCount: 1 }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    render(<NotificationCenter />);

    const trigger = screen.getByRole("button", { name: /Notifications/i });
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(screen.getByText("Mark all read")).toBeInTheDocument();
    });

    const markAllBtn = screen.getByRole("button", { name: /Mark all read/i });
    fireEvent.click(markAllBtn);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith("/api/notifications/mark-all-read", expect.objectContaining({ method: "POST" }));
    });
  });

  it("displays empty state when no notifications exist", async () => {
    (apiFetch as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      if (url === "/api/notifications/unread-count") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ unreadCount: 0 }),
        });
      }
      if (url === "/api/notifications") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([]),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    render(<NotificationCenter />);

    const trigger = screen.getByRole("button", { name: /Notifications/i });
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(screen.getByTestId("notifications-empty")).toBeInTheDocument();
      expect(screen.getByText("No notifications yet")).toBeInTheDocument();
    });
  });
});
