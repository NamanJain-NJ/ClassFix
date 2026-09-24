"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  Inbox,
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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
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
      return <Wrench className="size-4 text-blue-500" />;
    case "QUICKFIX_REQUESTED":
      return <Sparkles className="size-4 text-amber-500" />;
    case "QUICKFIX_ACCEPTED":
      return <CheckCircle2 className="size-4 text-green-500" />;
    case "QUICKFIX_DECLINED":
      return <AlertTriangle className="size-4 text-destructive" />;
    case "REPAIR_STARTED":
      return <Wrench className="size-4 text-blue-600" />;
    case "TICKET_RESOLVED":
      return <CheckCircle2 className="size-4 text-emerald-600" />;
    case "VERIFICATION_PENDING":
      return <Clock className="size-4 text-amber-600" />;
    case "TICKET_REOPENED":
      return <RotateCcw className="size-4 text-destructive" />;
    case "TICKET_ESCALATED":
      return <ArrowUpRight className="size-4 text-red-600" />;
    default:
      return <Bell className="size-4 text-muted-foreground" />;
  }
}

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

  const loadNotifications = useCallback(async () => {
    setLoading(true);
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

  // Poll unread count periodically
  useEffect(() => {
    loadUnreadCount();
    const interval = setInterval(loadUnreadCount, 30000);
    return () => clearInterval(interval);
  }, [loadUnreadCount]);

  // Load full list when opened
  useEffect(() => {
    if (open) {
      loadNotifications();
    }
  }, [open, loadNotifications]);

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

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="relative size-9 text-muted-foreground hover:text-foreground"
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
      </SheetTrigger>

      <SheetContent
        side="right"
        className="w-full sm:max-w-md p-0 flex flex-col h-full bg-card"
      >
        {/* Header */}
        <SheetHeader className="border-b border-border p-4 pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SheetTitle className="text-base font-semibold">Notifications</SheetTitle>
              {unreadCount > 0 && (
                <Badge variant="secondary" className="text-xs px-2 py-0.5">
                  {unreadCount} unread
                </Badge>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-xs gap-1.5 h-8 px-2 text-muted-foreground hover:text-foreground"
                onClick={handleMarkAllAsRead}
                disabled={markingAll}
              >
                <CheckCheck className="size-3.5" />
                <span>Mark all read</span>
              </Button>
            )}
          </div>

          {/* Filter Tabs - Standardized Segmented Control */}
          <div className="inline-flex items-center gap-1 pt-2">
            <div className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-muted/50 p-1">
              <Button
                type="button"
                variant={filter === "all" ? "default" : "ghost"}
                size="sm"
                className={cn("h-7 text-xs px-2.5 rounded-md font-medium", filter === "all" && "font-semibold shadow-xs")}
                onClick={() => setFilter("all")}
              >
                All ({notifications.length})
              </Button>
              <Button
                type="button"
                variant={filter === "unread" ? "default" : "ghost"}
                size="sm"
                className={cn("h-7 text-xs px-2.5 rounded-md font-medium", filter === "unread" && "font-semibold shadow-xs")}
                onClick={() => setFilter("unread")}
              >
                Unread ({unreadCount})
              </Button>
            </div>
          </div>
        </SheetHeader>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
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
                onClick={loadNotifications}
              >
                <RefreshCw className="size-3.5" />
                Retry
              </Button>
            </div>
          ) : displayedNotifications.length === 0 ? (
            <div
              className="flex flex-col items-center justify-center py-16 px-4 text-center text-muted-foreground"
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
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-primary hover:underline">
                            View
                            <ExternalLink className="size-2.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
