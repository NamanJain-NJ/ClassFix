import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import type { NotificationItem, UnreadCountResponse } from "./types";

export async function fetchNotifications(unreadOnly = false): Promise<NotificationItem[]> {
  const url = unreadOnly ? "/api/notifications?unreadOnly=true" : "/api/notifications";
  const res = await apiFetch(url);
  if (!res.ok) {
    throw new Error("Failed to fetch notifications");
  }
  return res.json();
}

export async function fetchUnreadCount(): Promise<number> {
  const res = await apiFetch("/api/notifications/unread-count");
  if (!res.ok) {
    throw new Error("Failed to fetch unread notification count");
  }
  const data: UnreadCountResponse = await res.json();
  return data.unreadCount ?? 0;
}

export async function markNotificationAsRead(id: number): Promise<NotificationItem> {
  await ensureCsrfCookie();
  const res = await apiFetch(`/api/notifications/${id}/read`, {
    method: "PATCH",
  });
  if (!res.ok) {
    throw new Error("Failed to mark notification as read");
  }
  return res.json();
}

export async function markAllNotificationsAsRead(): Promise<number> {
  await ensureCsrfCookie();
  const res = await apiFetch("/api/notifications/mark-all-read", {
    method: "POST",
  });
  if (!res.ok) {
    throw new Error("Failed to mark all notifications as read");
  }
  const data = await res.json();
  return data.markedCount ?? 0;
}
