"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  Filter,
  Search,
  Ticket,
  UserCheck,
  UserPlus,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Modal,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { notify } from "@/lib/notify";
import { isTicketStatus, type TicketStatus } from "@/lib/tickets/status";
import type { UserDetailRecord } from "@/lib/admin/types";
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

type TabType = "ALL" | "NEEDS_ATTENTION" | "IN_PROGRESS" | "COMPLETED";

export function AdminTicketsPanel() {
  const [tickets, setTickets] = useState<TicketRecord[] | null>(null);
  const [workers, setWorkers] = useState<UserDetailRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [activeTab, setActiveTab] = useState<TabType>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Assign Worker Modal
  const [assigningTicket, setAssigningTicket] = useState<TicketRecord | null>(null);
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>("");
  const [assignNote, setAssignNote] = useState<string>("");
  const [isAssigning, setIsAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  async function loadData() {
    try {
      setLoading(true);
      setError(null);
      const [ticketsRes, workersRes] = await Promise.all([
        apiFetch("/api/tickets"),
        apiFetch("/api/admin/users?role=MAINTENANCE_WORKER&status=ACTIVE"),
      ]);

      if (!ticketsRes.ok) {
        throw new Error("Failed to load tickets queue.");
      }
      const ticketList = (await ticketsRes.json()) as TicketRecord[];
      setTickets(ticketList);

      if (workersRes.ok) {
        const workerList = (await workersRes.json()) as UserDetailRecord[];
        setWorkers(workerList);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ticket queue.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  const filteredTickets = useMemo(() => {
    if (!tickets) return [];
    return tickets.filter((t) => {
      // Tab filter
      if (activeTab === "NEEDS_ATTENTION") {
        if (!["SUBMITTED", "UNDER_REVIEW", "ESCALATED"].includes(t.status)) return false;
      } else if (activeTab === "IN_PROGRESS") {
        if (!["APPROVED", "ASSIGNED", "IN_PROGRESS", "AWAITING_PARTS"].includes(t.status)) return false;
      } else if (activeTab === "COMPLETED") {
        if (!["RESOLVED", "VERIFICATION_PENDING", "VERIFIED", "CLOSED", "REJECTED"].includes(t.status))
          return false;
      }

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
          t.assignedWorkerName && t.assignedWorkerName.toLowerCase().includes(q);
        if (!matchesId && !matchesDesc && !matchesCategory && !matchesRoom && !matchesWorker)
          return false;
      }
      return true;
    });
  }, [tickets, activeTab, searchQuery]);

  function openAssignModal(ticket: TicketRecord) {
    setAssigningTicket(ticket);
    setSelectedWorkerId(ticket.assignedWorkerId || (workers[0]?.id ?? ""));
    setAssignNote("");
    setAssignError(null);
  }

  async function handleAssignWorker(e: React.FormEvent) {
    e.preventDefault();
    if (!assigningTicket) return;
    if (!selectedWorkerId) {
      setAssignError("Please select an active maintenance worker.");
      return;
    }

    try {
      setIsAssigning(true);
      setAssignError(null);
      await ensureCsrfCookie();

      const res = await apiFetch(`/api/tickets/${assigningTicket.id}/transitions`, {
        method: "POST",
        body: JSON.stringify({
          targetStatus: "ASSIGNED",
          workerId: selectedWorkerId,
          note: assignNote.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to assign worker to ticket.");
      }

      notify({
        title: `Ticket #${assigningTicket.id} assigned successfully.`,
        tone: "success",
      });
      setAssigningTicket(null);
      await loadData();
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : "Assignment failed.");
    } finally {
      setIsAssigning(false);
    }
  }

  if (loading && !tickets) {
    return <LoadingState label="Loading campus ticket queue..." />;
  }

  if (error && !tickets) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6" data-testid="admin-tickets-panel">
      {/* Collegiate Operations Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-r from-card via-card to-primary/5 p-6 shadow-xs">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary shadow-xs mb-2">
          <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>CAMPUS MAINTENANCE QUEUE · DISPATCH &amp; SUPERVISION</span>
        </div>
        <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          Classroom Maintenance Ticket Dispatch
        </h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          Triage incoming classroom reports, assign qualified technicians, track ongoing repairs, and inspect verification records.
        </p>
      </div>

      {/* Header Tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1 rounded-lg border border-border/80 bg-muted/50 p-1 shadow-2xs">
          <Button
            type="button"
            size="sm"
            variant={activeTab === "ALL" ? "default" : "ghost"}
            onClick={() => setActiveTab("ALL")}
            className="text-xs h-8 font-medium"
          >
            All Tickets
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === "NEEDS_ATTENTION" ? "default" : "ghost"}
            onClick={() => setActiveTab("NEEDS_ATTENTION")}
            className="text-xs h-8 font-medium"
          >
            Needs Attention
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === "IN_PROGRESS" ? "default" : "ghost"}
            onClick={() => setActiveTab("IN_PROGRESS")}
            className="text-xs h-8 font-medium"
          >
            Active Repairs
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === "COMPLETED" ? "default" : "ghost"}
            onClick={() => setActiveTab("COMPLETED")}
            className="text-xs h-8 font-medium"
          >
            Resolved &amp; Closed
          </Button>
        </div>

        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search tickets, rooms, workers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-xs"
          />
        </div>
      </div>

      {/* Tickets Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[80px]">ID</TableHead>
              <TableHead>Classroom</TableHead>
              <TableHead>Issue & Category</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Assigned Technician</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTickets.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                  No tickets found matching current view.
                </TableCell>
              </TableRow>
            ) : (
              filteredTickets.map((t) => (
                <TableRow key={t.id} data-testid={`ticket-row-${t.id}`}>
                  <TableCell>
                    <span className="font-mono text-xs font-semibold text-foreground">#{t.id}</span>
                  </TableCell>

                  <TableCell>
                    <div className="space-y-0.5">
                      <span className="text-xs font-semibold text-foreground block">
                        {t.classroomLabel || `Room ${t.classroomCode}`}
                      </span>
                      {t.sectionName && (
                        <span className="text-[10px] text-muted-foreground block">
                          Section {t.sectionName}
                        </span>
                      )}
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="space-y-1 max-w-xs">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5 bg-muted/40">
                          {t.category}
                        </Badge>
                        {t.assetIdentifier && (
                          <span className="font-mono text-[10px] text-muted-foreground">
                            [{t.assetIdentifier}]
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-foreground line-clamp-1">{t.description}</p>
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
                      status={isTicketStatus(t.status) ? t.status : ("SUBMITTED" as TicketStatus)}
                    />
                  </TableCell>

                  <TableCell>
                    {t.assignedWorkerName ? (
                      <div className="flex items-center gap-1 text-xs font-medium text-foreground">
                        <Wrench className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{t.assignedWorkerName}</span>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openAssignModal(t)}
                        className="h-7 text-[11px] gap-1 text-primary border-primary/40 hover:bg-primary/5"
                      >
                        <UserPlus className="h-3 w-3" />
                        Assign
                      </Button>
                    )}
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => openAssignModal(t)}
                        className="h-7 text-xs text-muted-foreground hover:text-foreground"
                        title={t.assignedWorkerName ? "Reassign Worker" : "Assign Worker"}
                      >
                        {t.assignedWorkerName ? "Reassign" : "Assign"}
                      </Button>

                      <ButtonLink
                        variant="outline"
                        size="sm"
                        href={`/app/tickets/${t.id}`}
                        className="h-7 text-xs"
                      >
                        Details
                      </ButtonLink>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Assign Worker Modal */}
      <Modal open={!!assigningTicket} onOpenChange={(open) => !open && setAssigningTicket(null)}>
        <ModalContent size="md">
          {assigningTicket && (
            <form onSubmit={(e) => void handleAssignWorker(e)} className="space-y-4">
              <ModalHeader>
                <ModalTitle>Dispatch Maintenance Technician</ModalTitle>
                <ModalDescription>
                  Assign ticket #{assigningTicket.id} ({assigningTicket.category} in Room{" "}
                  {assigningTicket.classroomCode}) to a staff worker.
                </ModalDescription>
              </ModalHeader>

              {assignError && (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{assignError}</span>
                </div>
              )}

              <div className="space-y-3">
                <Field id="assign-worker" label="Maintenance Worker">
                  {workers.length === 0 ? (
                    <p className="text-xs text-destructive">
                      No active maintenance workers found. Create or activate a worker in User Management first.
                    </p>
                  ) : (
                    <select
                      id="assign-worker"
                      value={selectedWorkerId}
                      onChange={(e) => setSelectedWorkerId(e.target.value)}
                      required
                      className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      <option value="">Select a worker...</option>
                      {workers.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.displayName} ({w.email}) — {w.activeTicketCount} active tickets
                        </option>
                      ))}
                    </select>
                  )}
                </Field>

                <Field id="assign-note" label="Dispatch Note (Optional)">
                  <Input
                    id="assign-note"
                    placeholder="e.g. Bring replacement capacitor and inspect breaker"
                    value={assignNote}
                    onChange={(e) => setAssignNote(e.target.value)}
                    maxLength={200}
                  />
                </Field>
              </div>

              <ModalFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAssigningTicket(null)}
                  disabled={isAssigning}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isAssigning || workers.length === 0}>
                  {isAssigning ? "Dispatching..." : "Assign Worker"}
                </Button>
              </ModalFooter>
            </form>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}
