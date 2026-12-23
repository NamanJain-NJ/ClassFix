"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  Inbox,
  HardHat,
  Wrench,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Clock,
  RotateCcw,
  ArrowUpRight,
  ExternalLink,
  Check,
  RefreshCw,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover } from "@base-ui/react/popover";
import { Skeleton } from "@/components/ui/skeleton";
import {
  fetchNotifications,
  fetchUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "@/lib/notifications/notification-api";
import type { NotificationItem } from "@/lib/notifications/types";
import { notify } from "@/lib/notify";

function formatRelativeTime(value: string | null): string {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  const diffMs = Date.now() - parsed.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function getEventIcon(type: string) {
  switch (type) {
    case "TICKET_SUBMITTED":
      return <Inbox className="size-4 text-primary" />;
    case "TICKET_ASSIGNED":
      return <HardHat className="size-4 text-blue-500" />;
    case "QUICKFIX_REQUESTED":
      return <Sparkles className="size-4 text-amber-500" />;
    case "QUICKFIX_ACCEPTED":
      return <CheckCircle2 className="size-4 text-green-500" />;
    case "QUICKFIX_DECLINED":
      return <AlertTriangle className="size-4 text-destructive" />;
    case "REPAIR_VERIFIED":
      return <CheckCircle2 className="size-4 text-green-500" />;
    case "TICKET_PROGRESS":
    case "REPAIR_STARTED":
      return <Wrench className="size-4 text-blue-600 dark:text-blue-300" />;
    case "TICKET_RESOLVED":
      return <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-300" />;
    case "TICKET_AWAITING_PARTS":
    case "MAINTENANCE_REVIEW_REQUIRED":
    case "VERIFICATION_PENDING":
      return <Clock className="size-4 text-amber-600 dark:text-amber-300" />;
    case "TICKET_REOPENED":
      return <RotateCcw className="size-4 text-destructive" />;
    case "TICKET_ESCALATED":
      return <ArrowUpRight className="size-4 text-red-600 dark:text-red-300" />;
    default:
      return <Bell className="size-4 text-muted-foreground" />;
  }
}

const refreshIntervalMs = 5000;

export function NotificationCenter() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState<number | null>(null);

  const loadUnreadCount = useCallback(async () => {
    try {
      const count = await fetchUnreadCount();
      setUnreadCount(count);
    } catch {
      // Ignore background poll errors
    }
  }, []);

  const loadNotifications = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const [items, count] = await Promise.all([
        fetchNotifications(false),
        fetchUnreadCount(),
      ]);
      setNotifications(items);
      setUnreadCount(count);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load notifications");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadNotifications();
    } else {
      void loadUnreadCount();
    }

    function refresh() {
      if (document.visibilityState === "hidden") return;
      if (open) {
        void loadNotifications(false);
      } else {
        void loadUnreadCount();
      }
    }

    const interval = window.setInterval(refresh, refreshIntervalMs);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [open, loadNotifications, loadUnreadCount]);

  async function handleMarkAsRead(item: NotificationItem, e?: React.MouseEvent) {
    if (e) e.stopPropagation();
    if (item.read) return;

    setMarkingId(item.id);
    try {
      await markNotificationAsRead(item.id);
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === item.id ? { ...n, read: true, readAt: new Date().toISOString() } : n
        )
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      notify({
        title: "Could not mark as read",
        tone: "error",
      });
    } finally {
      setMarkingId(null);
    }
  }

  async function handleMarkAllAsRead() {
    setMarkingAll(true);
    try {
      await markAllNotificationsAsRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, read: true, readAt: new Date().toISOString() }))
      );
      setUnreadCount(0);
      notify({
        title: "All marked as read",
        description: "Your notifications have been updated.",
        tone: "success",
      });
    } catch {
      notify({
        title: "Failed to mark all as read",
        tone: "error",
      });
    } finally {
      setMarkingAll(false);
    }
  }

  function handleNavigateToTicket(ticketId: string | null, item: NotificationItem) {
    if (!item.read) {
      handleMarkAsRead(item);
    }
    if (ticketId) {
      setOpen(false);
      router.push(`/app/tickets/${ticketId}`);
    }
  }

  const displayedNotifications =
    filter === "unread" ? notifications.filter((n) => !n.read) : notifications;

  const controls = (
    <div className="flex flex-wrap items-center gap-1 pt-2">
      <Button
        type="button"
        variant={filter === "all" ? "secondary" : "ghost"}
        size="sm"
        className="h-7 text-xs px-2.5 rounded-full"
        aria-pressed={filter === "all"}
        onClick={() => setFilter("all")}
      >
        All ({notifications.length})
      </Button>
      <Button
        type="button"
        variant={filter === "unread" ? "secondary" : "ghost"}
        size="sm"
        className="h-7 text-xs px-2.5 rounded-full"
        aria-pressed={filter === "unread"}
        onClick={() => setFilter("unread")}
      >
        Unread ({unreadCount})
      </Button>
      {unreadCount > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="ml-auto text-xs gap-1.5 h-8 px-2 text-muted-foreground hover:text-foreground"
          onClick={handleMarkAllAsRead}
          disabled={markingAll}
        >
          <CheckCheck className="size-3.5" />
          <span>Mark all read</span>
        </Button>
      )}
    </div>
  );

  const items = (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
      {loading ? (
        <div className="space-y-3" data-testid="notifications-loading">
          <Skeleton className="h-20 w-full rounded-lg" />
          <Skeleton className="h-20 w-full rounded-lg" />
          <Skeleton className="h-20 w-full rounded-lg" />
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
          <AlertTriangle className="size-8 text-destructive mb-2" />
          <p className="text-sm font-medium">{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3 gap-1.5"
            onClick={() => void loadNotifications()}
          >
            <RefreshCw className="size-3.5" />
            Retry
          </Button>
        </div>
      ) : displayedNotifications.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center py-9 px-4 text-center text-muted-foreground"
          data-testid="notifications-empty"
        >
          <div className="flex size-12 items-center justify-center rounded-full bg-muted/60 mb-3">
            <Bell className="size-6 text-muted-foreground/60" />
          </div>
          <p className="text-sm font-medium text-foreground">
            {filter === "unread" ? "No unread notifications" : "No notifications yet"}
          </p>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            {filter === "unread"
              ? "You are completely caught up on classroom maintenance events."
              : "Important updates on classroom tickets and QuickFix interventions will appear here."}
          </p>
        </div>
      ) : (
        displayedNotifications.map((item) => (
          <div
            key={item.id}
            data-testid={`notification-item-${item.id}`}
            className={`group relative rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
              !item.read
                ? "bg-primary/5 border-primary/30 hover:bg-primary/10"
                : "bg-card border-border/70 hover:bg-accent/40"
            }`}
            onClick={() => handleNavigateToTicket(item.ticketId, item)}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 shrink-0 rounded-md bg-background p-1.5 border border-border/60 shadow-xs">
                {getEventIcon(item.type)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <p
                    className={`text-xs font-semibold leading-tight truncate ${
                      !item.read ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {item.title}
                  </p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] text-muted-foreground">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                    {!item.read && (
                      <span
                        className="size-2 rounded-full bg-primary"
                        aria-label="Unread"
                        data-testid="unread-dot"
                      />
                    )}
                  </div>
                </div>

                <p className="mt-1 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                  {item.message}
                </p>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.classroomCode && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        {item.classroomCode}
                      </Badge>
                    )}
                    {item.ticketCategory && (
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        {item.ticketCategory}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {!item.read && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-6 text-muted-foreground hover:text-foreground"
                        aria-label="Mark as read"
                        onClick={(e) => handleMarkAsRead(item, e)}
                        disabled={markingId === item.id}
                      >
                        <Check className="size-3" />
                      </Button>
                    )}
                    {item.ticketId && (
                      <button
                        type="button"
                        className="inline-flex cursor-pointer items-center gap-0.5 rounded-sm text-[10px] font-medium text-primary hover:underline"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleNavigateToTicket(item.ticketId, item);
                        }}
                      >
                        Open ticket
                        <ExternalLink className="size-2.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="relative size-11 text-muted-foreground hover:text-foreground"
            aria-label={
              unreadCount > 0
                ? `Notifications (${unreadCount} unread)`
                : "Notifications"
            }
          />
        }
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span
            data-testid="unread-badge"
            className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground shadow-sm"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={8} collisionPadding={12} className="z-50">
          <Popover.Popup
            className="flex max-h-[min(34rem,var(--available-height))] w-[min(25rem,calc(100vw-1.5rem))] origin-(--transform-origin) flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl outline-none motion-safe:transition-[opacity,transform,translate,scale] motion-safe:duration-200 motion-safe:ease-out motion-safe:data-starting-style:-translate-y-2 motion-safe:data-starting-style:scale-95 motion-safe:data-starting-style:opacity-0 motion-safe:data-ending-style:-translate-y-2 motion-safe:data-ending-style:scale-95 motion-safe:data-ending-style:opacity-0"
          >
            <div className="shrink-0 border-b border-border p-4 pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2 py-1.5">
                  <Popover.Title className="text-base font-semibold">Notifications</Popover.Title>
                  {unreadCount > 0 && (
                    <Badge variant="secondary" className="text-xs px-2 py-0.5">
                      {unreadCount} unread
                    </Badge>
                  )}
                </div>
                <Popover.Close render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Close notifications" />}>
                  <X aria-hidden="true" />
                </Popover.Close>
              </div>

              {controls}
            </div>
            {items}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
