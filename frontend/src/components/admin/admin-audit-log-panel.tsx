"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Clock,
  Filter,
  RefreshCw,
  ScrollText,
  Shield,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataPagination } from "@/components/ui/data-pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { apiFetch } from "@/lib/api";
import type { AuditLogPage, AuditLogRecord } from "@/lib/admin/types";

const AUDIT_ACTIONS = [
  { value: "ALL", label: "All Audit Actions" },
  { value: "USER_CREATED", label: "User Created" },
  { value: "USER_UPDATED", label: "User Updated" },
  { value: "USER_STATUS_CHANGED", label: "User Status Changed" },
  { value: "USER_PASSWORD_RESET", label: "User Password Reset" },
  { value: "CR_ASSIGNED", label: "CR Assigned" },
  { value: "CR_UNASSIGNED", label: "CR Unassigned" },
  { value: "CLASSROOM_CREATED", label: "Classroom Created" },
  { value: "CLASSROOM_UPDATED", label: "Classroom Updated" },
  { value: "QR_ROTATED", label: "QR Rotated" },
  { value: "QR_REVOKED", label: "QR Revoked" },
  { value: "ASSET_CREATED", label: "Asset Created" },
  { value: "ASSET_UPDATED", label: "Asset Updated" },
  { value: "TICKET_ASSIGNED", label: "Ticket Assigned" },
  { value: "TICKET_STATUS_CHANGED", label: "Ticket Status Changed" },
  { value: "TICKET_ESCALATED", label: "Ticket Escalated" },
  { value: "TICKET_REJECTED", label: "Ticket Rejected" },
  { value: "TICKET_REOPENED", label: "Ticket Reopened" },
  { value: "TICKET_CLOSED", label: "Ticket Closed" },
];

function formatActionLabel(action: string): string {
  return action
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

function formatTimestamp(isoString: string): { relative: string; exact: string } {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return { relative: isoString, exact: isoString };

  const diffMs = Date.now() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  let relative = "just now";
  if (diffMins >= 1 && diffMins < 60) relative = `${diffMins}m ago`;
  else if (diffMins >= 60 && diffMins < 1440) relative = `${Math.floor(diffMins / 60)}h ago`;
  else if (diffMins >= 1440) relative = `${Math.floor(diffMins / 1440)}d ago`;

  return { relative, exact: d.toLocaleString() };
}

export function AdminAuditLogPanel() {
  const [data, setData] = useState<AuditLogPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Pagination & Filters
  const [page, setPage] = useState(1); // 1-indexed for DataPagination
  const [actionFilter, setActionFilter] = useState("ALL");
  const pageSize = 20;

  async function loadLogs(targetPage = page, targetAction = actionFilter) {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      params.set("page", String(targetPage - 1)); // 0-indexed for Spring Data
      params.set("size", String(pageSize));
      if (targetAction !== "ALL") {
        params.set("action", targetAction);
      }

      const res = await apiFetch(`/api/admin/audit-logs?${params.toString()}`);
      if (!res.ok) {
        throw new Error("Failed to load audit logs.");
      }
      const pageData = (await res.json()) as AuditLogPage;
      setData(pageData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load audit logs.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLogs(page, actionFilter);
  }, [page, actionFilter]);

  function handleActionChange(newAction: string) {
    setActionFilter(newAction);
    setPage(1);
  }

  if (loading && !data) {
    return <LoadingState label="Loading immutable security audit trail..." />;
  }

  if (error && !data) {
    return <ErrorState description={error} onRetry={() => void loadLogs()} />;
  }

  const logs = data?.content ?? [];
  const totalElements = data?.totalElements ?? 0;

  return (
    <div className="space-y-6" data-testid="admin-audit-log-panel">
      {/* Collegiate Operations Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-r from-card via-card to-primary/5 p-6 shadow-xs">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary shadow-xs mb-2">
          <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>SECURITY &amp; COMPLIANCE · IMMUTABLE AUDIT TRAIL</span>
        </div>
        <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          System Security &amp; Administrative Audit Trail
        </h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          Inspect immutable records of administrative actions, account provisioning, password resets, and room token rotations.
        </p>
      </div>

      {/* Overview and Filter Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <ScrollText className="h-5 w-5 text-primary" />
          <h2 className="font-heading text-lg font-semibold tracking-tight">System Audit Trail</h2>
          <span className="text-xs text-muted-foreground">({totalElements} events recorded)</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Filter className="h-3.5 w-3.5" /> Action:
          </span>
          <select
            value={actionFilter}
            aria-label="Filter audit logs by action"
            onChange={(e) => handleActionChange(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
          >
            {AUDIT_ACTIONS.map((action) => (
              <option key={action.value} value={action.value}>
                {action.label}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadLogs(page, actionFilter)}
            className="h-9 gap-1 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[180px]">Timestamp</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Target Entity</TableHead>
              <TableHead>Client IP</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                  No audit logs found matching the selected action filter.
                </TableCell>
              </TableRow>
            ) : (
              logs.map((log) => {
                const time = formatTimestamp(log.createdAt);
                const isSensitive =
                  log.action.includes("PASSWORD") ||
                  log.action.includes("STATUS") ||
                  log.action.includes("REVOKED");
                return (
                  <TableRow key={log.id} data-testid={`audit-row-${log.id}`}>
                    <TableCell>
                      <div className="space-y-0.5">
                        <span className="text-xs font-medium text-foreground block">{time.relative}</span>
                        <span className="text-[10px] text-muted-foreground block font-mono">{time.exact}</span>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-foreground block truncate">
                            {log.actorName || "System"}
                          </span>
                          <span className="text-[10px] text-muted-foreground block">
                            {log.actorRole || "SYSTEM"}
                          </span>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge
                        variant={isSensitive ? "destructive" : "outline"}
                        className={`text-xs font-mono font-medium ${
                          !isSensitive ? "bg-muted/50" : ""
                        }`}
                      >
                        {formatActionLabel(log.action)}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      <span className="font-mono text-xs text-foreground bg-muted/60 px-2 py-1 rounded border border-border/80">
                        {log.entityType}:{log.entityId}
                      </span>
                    </TableCell>

                    <TableCell>
                      <span className="font-mono text-xs text-muted-foreground">
                        {log.ipAddress || "Internal"}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination Controls */}
      <DataPagination
        page={page}
        pageSize={pageSize}
        totalItems={totalElements}
        onPageChange={(nextPage) => setPage(nextPage)}
      />
    </div>
  );
}

