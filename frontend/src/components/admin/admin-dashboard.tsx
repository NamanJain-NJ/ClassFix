"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Package,
  ScrollText,
  ShieldCheck,
  Ticket,
  Users,
  HardHat,
  Wrench,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { useLiveRefresh } from "@/lib/hooks/use-live-refresh";
import { apiFetch } from "@/lib/api";
import { isTicketStatus, type TicketStatus } from "@/lib/tickets/status";
import type { AdminOverviewData, AuditLogRecord } from "@/lib/admin/types";
import type { TicketRecord } from "@/lib/tickets/types";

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

function formatAuditAction(action: string): string {
  return action
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

export function AdminDashboard() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadOverview(signal?: AbortSignal) {
    try {
      if (!signal) {
        setLoading(true);
        setError(null);
      }
      const res = await apiFetch("/api/admin/overview", { signal });
      if (!res.ok) {
        throw new Error("Failed to load administration overview.");
      }
      const json = (await res.json()) as AdminOverviewData;
      if (signal?.aborted) return;
      setData(json);
      setError(null);
    } catch (err) {
      if (signal?.aborted) return;
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => controller.abort();
  }, []);

  useLiveRefresh(loadOverview, { paused: loading });

  if (loading && !data) {
    return <LoadingState label="Loading admin operations dashboard..." />;
  }

  if (error && !data) {
    return <ErrorState description={error} onRetry={() => void loadOverview()} />;
  }

  if (!data) {
    return <EmptyState title="No system data" description="System telemetry is unavailable at this time." />;
  }

  const rawTicketsByStatus = data.ticketsByStatus || {};
  const statusMap: Record<string, number> = {
    SUBMITTED: data.openTickets ?? 0,
    UNDER_REVIEW: 0,
    APPROVED: 0,
    ASSIGNED: 0,
    IN_PROGRESS: data.inProgressTickets ?? 0,
    AWAITING_PARTS: data.onHoldTickets ?? 0,
    ESCALATED: 0,
    RESOLVED: data.resolvedTickets ?? 0,
    CLOSED: data.closedTickets ?? 0,
    ...rawTicketsByStatus,
  };

  const activeTicketsCount =
    data.openTickets !== undefined || data.inProgressTickets !== undefined || data.onHoldTickets !== undefined
      ? (data.openTickets ?? 0) + (data.inProgressTickets ?? 0) + (data.onHoldTickets ?? 0)
      : Object.entries(statusMap).reduce((acc, [status, count]) => {
          if (["SUBMITTED", "UNDER_REVIEW", "APPROVED", "ASSIGNED", "IN_PROGRESS", "AWAITING_PARTS", "ESCALATED", "REOPENED"].includes(status)) {
            return acc + count;
          }
          return acc;
        }, 0);

  const totalActiveAssets = data.activeAssets ?? data.totalActiveAssets ?? 0;
  const totalRetiredAssets = data.retiredAssets ?? data.totalRetiredAssets ?? 0;
  const totalAssetsCount = data.totalAssets ?? (totalActiveAssets + totalRetiredAssets);
  const recentTickets = Array.isArray(data.recentTickets) ? data.recentTickets : [];
  const recentAudits = Array.isArray(data.recentAudits) ? data.recentAudits : [];

  const keyStatuses: { key: string; label: string; tone: "info" | "warning" | "success" | "destructive" | "neutral" }[] = [
    { key: "SUBMITTED", label: "Submitted", tone: "info" },
    { key: "UNDER_REVIEW", label: "Under Review", tone: "info" },
    { key: "APPROVED", label: "Approved", tone: "info" },
    { key: "ASSIGNED", label: "Assigned", tone: "info" },
    { key: "IN_PROGRESS", label: "In Progress", tone: "warning" },
    { key: "AWAITING_PARTS", label: "Awaiting Parts", tone: "warning" },
    { key: "ESCALATED", label: "Escalated", tone: "destructive" },
    { key: "RESOLVED", label: "Resolved", tone: "success" },
    { key: "CLOSED", label: "Closed", tone: "neutral" },
  ];

  const maxStatusCount = Math.max(1, ...keyStatuses.map(({ key }) => statusMap[key] ?? 0));
  const barColor = {
    info: "bg-primary",
    warning: "bg-warning",
    success: "bg-success",
    destructive: "bg-destructive",
    neutral: "bg-muted-foreground",
  };

  return (
    <div className="space-y-8" data-testid="admin-dashboard">
      {/* Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Campus Accounts</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold tracking-tight tabular-nums">{data.totalUsers}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-emerald-600 font-medium dark:text-emerald-400">{data.activeUsers} active</span>
              {data.disabledUsers > 0 && <span> · {data.disabledUsers} disabled</span>}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Classrooms</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold tracking-tight tabular-nums">{data.totalClassrooms}</div>
            <p className="text-xs text-muted-foreground mt-1">Configured learning spaces</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Classroom Assets</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold tracking-tight tabular-nums">{totalAssetsCount}</div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-emerald-600 font-medium dark:text-emerald-400">{totalActiveAssets} active</span>
              {totalRetiredAssets > 0 && <span> · {totalRetiredAssets} retired</span>}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Tickets</CardTitle>
            <Wrench className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold tracking-tight tabular-nums text-amber-600 dark:text-amber-400">{activeTicketsCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Requiring review, worker, or parts</p>
          </CardContent>
        </Card>
      </div>

      {/* Ticket Lifecycle Overview */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-semibold">Ticket Lifecycle Distribution</CardTitle>
              <CardDescription>Live breakdown across all maintenance workflow stages</CardDescription>
            </div>
            <Link
              href="/app/oversight"
              className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
            >
              Monitor campus tickets <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
            {keyStatuses.map(({ key, label, tone }) => {
              const count = statusMap[key] ?? 0;
              return (
                <li key={key} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-semibold tabular-nums">{count}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <div
                      className={`h-full rounded-full ${barColor[tone]}`}
                      style={{ width: `${(count / maxStatusCount) * 100}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Link
          href="/app/users"
          className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="space-y-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
              <Users className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-sm group-hover:text-primary transition-colors">User Management</h3>
            <p className="text-xs text-muted-foreground">Manage administrator and Class Representative accounts.</p>
          </div>
          <div className="mt-4 flex items-center text-xs font-medium text-primary">
            Open accounts <ArrowRight className="ml-1 h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>

        <Link
          href="/app/workers"
          className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="space-y-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
              <HardHat className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-sm">Workers</h3>
            <p className="text-xs text-muted-foreground">Manage technician profiles and designate maintenance coordinators.</p>
          </div>
          <div className="mt-4 flex items-center text-xs font-medium text-primary">
            Open workers <ArrowRight className="ml-1 h-3 w-3" />
          </div>
        </Link>

        <Link
          href="/app/classrooms"
          className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="space-y-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
              <Building2 className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-sm group-hover:text-primary transition-colors">Classrooms & Sections</h3>
            <p className="text-xs text-muted-foreground">Manage learning spaces, room codes, QR tokens, and section mappings.</p>
          </div>
          <div className="mt-4 flex items-center text-xs font-medium text-primary">
            Open classrooms <ArrowRight className="ml-1 h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>

        <Link
          href="/app/assets"
          className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="space-y-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
              <Package className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-sm group-hover:text-primary transition-colors">Asset Inventory</h3>
            <p className="text-xs text-muted-foreground">Track campus electricals, AV equipment, ACs, and maintenance status.</p>
          </div>
          <div className="mt-4 flex items-center text-xs font-medium text-primary">
            Open inventory <ArrowRight className="ml-1 h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>

        <Link
          href="/app/audit"
          className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="space-y-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
              <ScrollText className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-sm group-hover:text-primary transition-colors">Security Audit Log</h3>
            <p className="text-xs text-muted-foreground">Inspect immutable audit trail of account edits, transitions, and resets.</p>
          </div>
          <div className="mt-4 flex items-center text-xs font-medium text-primary">
            View audit records <ArrowRight className="ml-1 h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>
      </div>

      {/* Split Section: Recent Tickets & Recent Audit Events */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Tickets */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-semibold">Recent Ticket Reports</CardTitle>
              <CardDescription>Latest classroom maintenance submissions</CardDescription>
            </div>
            <Link href="/app/oversight" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentTickets.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No recent tickets logged.</p>
            ) : (
              recentTickets.slice(0, 5).map((ticket: TicketRecord) => (
                <Link
                  key={ticket.id}
                  href={`/app/tickets/${ticket.id}`}
                  className="flex items-center justify-between rounded-lg border border-border/60 p-3 hover:bg-muted/40 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground">#{ticket.id}</span>
                      <span className="text-xs font-medium text-foreground truncate">{ticket.classroomLabel || `Room ${ticket.classroomCode}`}</span>
                      <span className="text-xs text-muted-foreground">· {ticket.category}</span>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-1">{ticket.description}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <StatusBadge
                      status={isTicketStatus(ticket.status) ? ticket.status : ("SUBMITTED" as TicketStatus)}
                    />
                    <span className="text-[10px] text-muted-foreground">{formatRelativeTime(ticket.createdAt)}</span>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Audit Log */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-semibold">Recent Audit Trail</CardTitle>
              <CardDescription>Security and administrative modifications</CardDescription>
            </div>
            <Link href="/app/audit" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentAudits.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No administrative activity logged.</p>
            ) : (
              recentAudits.slice(0, 5).map((audit: AuditLogRecord) => (
                <div
                  key={audit.id}
                  className="flex items-start justify-between rounded-lg border border-border/60 p-3"
                >
                  <div className="min-w-0 flex-1 space-y-1 pr-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {formatAuditAction(audit.action)}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">
                        {audit.entityType}:{audit.entityId}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      By {audit.actorName || "System"} ({audit.actorRole || "SYSTEM"})
                      {audit.ipAddress && ` from ${audit.ipAddress}`}
                    </p>
                  </div>
                  <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                    {formatRelativeTime(audit.createdAt)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

