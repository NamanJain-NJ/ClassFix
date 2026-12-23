"use client";

import { useCallback, useEffect, useState } from "react";
import { Filter, RefreshCw, ScrollText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataPagination } from "@/components/ui/data-pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { useLiveRefresh } from "@/lib/hooks/use-live-refresh";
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
  { value: "CLASSROOM_DELETED", label: "Classroom Deleted" },
  { value: "PROGRAM_CREATED", label: "Program Created" },
  { value: "SECTION_ASSIGNED", label: "Section Assigned" },
  { value: "QR_ISSUED", label: "QR Issued" },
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
  { value: "QUICKFIX_REQUESTED", label: "QuickFix Requested" },
  { value: "QUICKFIX_ACCEPTED", label: "QuickFix Accepted" },
  { value: "QUICKFIX_DECLINED", label: "QuickFix Declined" },
  { value: "QUICKFIX_ESCALATED", label: "QuickFix Escalated" },
  { value: "QUICKFIX_RESOLVED", label: "QuickFix Resolved" },
  { value: "QUICKFIX_VERIFIED", label: "QuickFix Verified" },
];

const pageSize = 20;
const legacyLimit = 100;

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
  const [refreshCount, setRefreshCount] = useState(0);
  const [limitedHistory, setLimitedHistory] = useState(false);

  // Pagination & Filters
  const [page, setPage] = useState(1); // 1-indexed for DataPagination
  const [actionFilter, setActionFilter] = useState("ALL");

  const loadLogs = useCallback(async (signal: AbortSignal) => {
    try {
      const offset = (page - 1) * pageSize;
      const params = new URLSearchParams({
        page: String(page - 1),
        size: String(pageSize),
        limit: String(legacyLimit),
      });
      if (actionFilter !== "ALL") {
        params.set("action", actionFilter);
      }

      const res = await apiFetch(`/api/admin/audit-logs?${params.toString()}`, { signal });
      if (!res.ok) {
        throw new Error("Failed to load audit logs.");
      }
      const response = (await res.json()) as AuditLogPage | AuditLogRecord[];
      if (signal.aborted) return;
      const pageData = Array.isArray(response)
        ? {
            content: response.slice(offset, offset + pageSize),
            totalElements: response.length,
            totalPages: Math.ceil(response.length / pageSize),
            number: page - 1,
            size: pageSize,
          }
        : response;
      setLimitedHistory(Array.isArray(response) && response.length === legacyLimit);
      setData(pageData);
      setError(null);
    } catch (err) {
      if (!signal.aborted) setError(err instanceof Error ? err.message : "Failed to load audit logs.");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [page, actionFilter]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    void loadLogs(controller.signal);
    return () => controller.abort();
  }, [loadLogs, refreshCount]);

  useLiveRefresh(loadLogs, {
    paused: loading,
    scope: `${page}:${actionFilter}:${refreshCount}`,
    intervalMs: 5_000,
  });

  function refreshLogs() {
    setRefreshCount((count) => count + 1);
  }

  function handleActionChange(newAction: string) {
    setActionFilter(newAction);
    setPage(1);
  }

  if (loading && !data) {
    return <LoadingState label="Loading immutable security audit trail..." />;
  }

  if (error && !data) {
    return <ErrorState description={error} onRetry={refreshLogs} />;
  }

  const logs = data?.content ?? [];
  const totalElements = data?.totalElements ?? 0;

  return (
    <div className="space-y-6" data-testid="admin-audit-log-panel">
      {/* Overview and Filter Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <ScrollText className="h-5 w-5 text-primary" />
          <h2 className="font-heading text-lg font-semibold tracking-tight">System Audit Trail</h2>
          <span className="text-xs text-muted-foreground">
            {limitedHistory ? `Showing latest ${totalElements} events` : `${totalElements} events recorded`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" /> Action:
          </span>
          <select
            value={actionFilter}
            aria-label="Filter audit logs by action"
            onChange={(e) => handleActionChange(e.target.value)}
            className="h-9 min-w-0 max-w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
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
            onClick={refreshLogs}
            disabled={loading}
            className="h-9 gap-1 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {error && <p role="status" className="text-sm text-destructive">{error} Showing the last loaded events.</p>}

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
                  {actionFilter === "ALL" ? "No audit events recorded yet." : "No audit events match the selected action."}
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

