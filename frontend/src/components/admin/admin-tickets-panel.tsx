"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search, HardHat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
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
import { isTicketStatus, type TicketStatus } from "@/lib/tickets/status";
import { TicketPhoto } from "@/components/tickets/ticket-photo";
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

const TICKET_VIEWS = {
  ALL: { label: "All tickets", statuses: [] },
  NEEDS_ATTENTION: {
    label: "Needs attention",
    statuses: [
      "SUBMITTED",
      "OPEN",
      "UNDER_REVIEW",
      "ESCALATED",
      "REOPENED",
      "REJECTED_RESOLUTION",
    ],
  },
  IN_PROGRESS: {
    label: "Active repairs",
    statuses: ["APPROVED", "ASSIGNED", "IN_PROGRESS", "AWAITING_PARTS"],
  },
  MAINTENANCE_REVIEW: { label: "Maintenance review", statuses: ["RESOLVED"] },
  VERIFICATION: {
    label: "Awaiting CR verification",
    statuses: ["VERIFICATION_PENDING"],
  },
  COMPLETED: {
    label: "Completed",
    statuses: ["VERIFIED", "CLOSED", "REJECTED", "CANCELLED"],
  },
} as const satisfies Record<string, { label: string; statuses: readonly string[] }>;

type TabType = keyof typeof TICKET_VIEWS;

export function AdminTicketsPanel() {
  const [tickets, setTickets] = useState<TicketRecord[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [activeTab, setActiveTab] = useState<TabType>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  function loadData(signal?: AbortSignal) {
    return apiFetch("/api/tickets", { signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load the campus ticket list.");
        const records = (await response.json()) as TicketRecord[];
        if (signal?.aborted) return;
        setTickets(records);
        setError(null);
      })
      .catch((failure: unknown) => {
        if (!signal?.aborted)
          setError(
            failure instanceof Error ? failure.message : "Could not load tickets.",
          );
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false);
      });
  }

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, []);

  useLiveRefresh(loadData, { paused: loading, intervalMs: 10_000 });

  function refreshTickets() {
    setLoading(true);
    void loadData();
  }

  const filteredTickets = useMemo(() => {
    if (!tickets) return [];
    return tickets.filter((t) => {
      const statuses: readonly string[] = TICKET_VIEWS[activeTab].statuses;
      if (statuses.length > 0 && !statuses.includes(t.status)) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesId = t.id.toLowerCase().includes(q);
        const matchesDesc = t.description.toLowerCase().includes(q);
        const matchesCategory = t.category.toLowerCase().includes(q);
        const matchesRoom =
          t.classroomCode.toLowerCase().includes(q) ||
          (t.classroomLabel && t.classroomLabel.toLowerCase().includes(q));
        const matchesWorker =
          (t.assignedWorker?.name ?? t.assignedWorkerName)?.toLowerCase().includes(q) ||
          t.assignedWorker?.profession?.toLowerCase().includes(q);
        if (
          !matchesId &&
          !matchesDesc &&
          !matchesCategory &&
          !matchesRoom &&
          !matchesWorker
        )
          return false;
      }
      return true;
    });
  }, [tickets, activeTab, searchQuery]);

  if (loading && !tickets) {
    return <LoadingState label="Loading campus ticket queue..." />;
  }

  if (error && !tickets) {
    return <ErrorState description={error} onRetry={refreshTickets} />;
  }

  return (
    <div className="space-y-6" data-testid="admin-tickets-panel">
      {/* Header Tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="border-border bg-muted/40 flex flex-wrap gap-1 rounded-lg border p-1">
          {(Object.keys(TICKET_VIEWS) as TabType[]).map((key) => (
            <Button
              key={key}
              type="button"
              size="sm"
              aria-pressed={activeTab === key}
              variant={activeTab === key ? "default" : "ghost"}
              onClick={() => setActiveTab(key)}
              className="h-8 text-xs"
            >
              {TICKET_VIEWS[key].label}
            </Button>
          ))}
        </div>

        <div className="relative max-w-xs flex-1">
          <Search className="text-muted-foreground absolute top-2.5 left-2.5 h-4 w-4" />
          <Input
            type="search"
            placeholder="Search tickets, rooms, workers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 pl-9"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-sm">{filteredTickets.length} tickets</p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={loading}
          onClick={refreshTickets}
        >
          <RefreshCw className="size-4" /> Refresh
        </Button>
      </div>

      {/* Tickets Table */}
      <div className="border-border bg-card overflow-hidden rounded-xl border shadow-xs">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[80px]">ID</TableHead>
              <TableHead>Classroom</TableHead>
              <TableHead>Issue & Category</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Assigned Technician</TableHead>
              <TableHead className="text-right">Tracking</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTickets.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-muted-foreground h-32 text-center">
                  No tickets found matching current view.
                </TableCell>
              </TableRow>
            ) : (
              filteredTickets.map((t) => (
                <TableRow key={t.id} data-testid={`ticket-row-${t.id}`}>
                  <TableCell>
                    <span className="text-foreground font-mono text-xs font-semibold">
                      #{t.id}
                    </span>
                  </TableCell>

                  <TableCell>
                    <div className="space-y-0.5">
                      <span className="text-foreground block text-xs font-semibold">
                        {t.classroomLabel || `Room ${t.classroomCode}`}
                      </span>
                      {t.sectionName && (
                        <span className="text-muted-foreground block text-[10px]">
                          Section {t.sectionName}
                        </span>
                      )}
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="max-w-xs space-y-1">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className="bg-muted/40 px-1.5 py-0 text-[10px]"
                        >
                          {t.category}
                        </Badge>
                        {t.assetIdentifier && (
                          <span className="text-muted-foreground font-mono text-[10px]">
                            [{t.assetIdentifier}]
                          </span>
                        )}
                      </div>
                      <p className="text-foreground line-clamp-1 text-xs">
                        {t.description}
                      </p>
                      {t.attachments?.[0] && (
                        <TicketPhoto
                          key={t.attachments[0].id}
                          attachment={t.attachments[0]}
                        />
                      )}
                    </div>
                  </TableCell>

                  <TableCell>
                    <Badge
                      variant={
                        t.priority === "URGENT" || t.priority === "HIGH"
                          ? "destructive"
                          : t.priority === "MEDIUM"
                            ? "secondary"
                            : "outline"
                      }
                      className="text-[10px]"
                    >
                      {t.priority}
                    </Badge>
                  </TableCell>

                  <TableCell>
                    <StatusBadge
                      status={
                        isTicketStatus(t.status)
                          ? t.status
                          : ("SUBMITTED" as TicketStatus)
                      }
                    />
                  </TableCell>

                  <TableCell>
                    {t.assignedWorker || t.assignedWorkerName ? (
                      <div className="text-foreground flex items-center gap-1 text-xs font-medium">
                        <HardHat className="text-muted-foreground h-3.5 w-3.5" />
                        <span>
                          {t.assignedWorker?.name ?? t.assignedWorkerName}
                          {t.assignedWorker?.profession &&
                            ` · ${t.assignedWorker.profession}`}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-xs">Unassigned</span>
                    )}
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <ButtonLink
                        variant="outline"
                        size="sm"
                        href={`/app/tickets/${t.id}`}
                        className="h-7 text-xs"
                      >
                        Track ticket
                      </ButtonLink>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
