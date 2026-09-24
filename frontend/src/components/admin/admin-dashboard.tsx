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
  Wrench,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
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

  async function loadOverview() {
    try {
      setLoading(true);
      setError(null);
      const res = await apiFetch("/api/admin/overview");
      if (!res.ok) {
        throw new Error("Failed to load administration overview.");
      }
      const json = (await res.json()) as AdminOverviewData;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadOverview();
  }, []);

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

  return (
    <div className="space-y-8" data-testid="admin-dashboard">
      {/* Metric Cards - Compact & Data-Dense */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4 transition-all hover:border-primary/40 hover:shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Campus Accounts</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Users className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">{data.totalUsers}</div>
          <p className="text-xs text-muted-foreground mt-0.5">
            <span className="text-emerald-600 font-medium dark:text-emerald-400">{data.activeUsers} active</span>
            {data.disabledUsers > 0 && <span> · {data.disabledUsers} disabled</span>}
          </p>
        </Card>

        <Card className="p-4 transition-all hover:border-primary/40 hover:shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Classrooms</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Building2 className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">{data.totalClassrooms}</div>
          <p className="text-xs text-muted-foreground mt-0.5">Configured learning spaces</p>
        </Card>

        <Card className="p-4 transition-all hover:border-primary/40 hover:shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Classroom Assets</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Package className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">{totalAssetsCount}</div>
          <p className="text-xs text-muted-foreground mt-0.5">
            <span className="text-emerald-600 font-medium dark:text-emerald-400">{totalActiveAssets} active</span>
            {totalRetiredAssets > 0 && <span> · {totalRetiredAssets} retired</span>}
          </p>
        </Card>

        <Card className="p-4 transition-all hover:border-amber-500/40 hover:shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Active Tickets</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Wrench className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400">{activeTicketsCount}</div>
          <p className="text-xs text-muted-foreground mt-0.5">Requiring review, worker, or parts</p>
        </Card>
      </div>

      {/* Ticket Lifecycle Overview - Cohesive with Stat Cards */}
      <Card className="p-4 sm:p-5 transition-all hover:border-border">
        <div className="flex items-center justify-between mb-3.5">
          <div>
            <h3 className="font-heading text-sm font-semibold tracking-tight text-foreground">Ticket Lifecycle Distribution</h3>
            <p className="text-xs text-muted-foreground">Live breakdown across all maintenance workflow stages</p>
          </div>
          <Link
            href="/app/tickets"
            className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
          >
            View ticket queue <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9">
          {keyStatuses.map((s) => {
            const count = statusMap[s.key] ?? 0;
            return (
              <div
                key={s.key}
                className="rounded-lg border border-border/80 bg-muted/20 p-2.5 text-center transition-all hover:bg-muted/40 hover:border-primary/40 hover:shadow-xs"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground truncate" title={s.label}>
                  {s.label}
                </p>
                <p className="mt-1 text-lg font-bold tracking-tight text-foreground">{count}</p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/app/users"
          className="group flex flex-col justify-between rounded-lg border border-border/80 bg-card p-4.5 shadow-xs transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="space-y-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
              <Users className="h-4.5 w-4.5" />
            </div>
            <h3 className="font-semibold text-sm group-hover:text-primary transition-colors">User Management</h3>
            <p className="text-xs text-muted-foreground">Manage campus accounts, CR classroom roles, and staff credentials.</p>
          </div>
          <div className="mt-4 flex items-center text-xs font-medium text-primary">
            Open accounts <ArrowRight className="ml-1 h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>

        <Link
          href="/app/classrooms"
          className="group flex flex-col justify-between rounded-lg border border-border/80 bg-card p-4.5 shadow-xs transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="space-y-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
              <Building2 className="h-4.5 w-4.5" />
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
          className="group flex flex-col justify-between rounded-lg border border-border/80 bg-card p-4.5 shadow-xs transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="space-y-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
              <Package className="h-4.5 w-4.5" />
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
          className="group flex flex-col justify-between rounded-lg border border-border/80 bg-card p-4.5 shadow-xs transition-all hover:border-primary/50 hover:shadow-sm"
        >
          <div className="space-y-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
              <ScrollText className="h-4.5 w-4.5" />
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
            <Link href="/app/tickets" className="text-xs font-medium text-primary hover:underline">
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

