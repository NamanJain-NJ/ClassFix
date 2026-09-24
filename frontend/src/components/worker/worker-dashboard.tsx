"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  PackageCheck,
  PauseCircle,
  Play,
  QrCode,
  RefreshCw,
  Sparkles,
  Upload,
  UserCheck,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmationDialog } from "@/components/feedback/confirmation-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { notify } from "@/lib/notify";
import { isTicketStatus, type TicketStatus } from "@/lib/tickets/status";
import type { TicketRecord } from "@/lib/tickets/types";
import type { WorkerDashboardData, WorkerQueueType } from "@/lib/worker/types";

function formatWhen(value: string | null): string {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString();
}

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

export function WorkerDashboard() {
  const [data, setData] = useState<WorkerDashboardData | null>(null);
  const [activeTab, setActiveTab] = useState<WorkerQueueType>("active");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Transition modal state
  const [transitionTicket, setTransitionTicket] = useState<TicketRecord | null>(null);
  const [transitionTarget, setTransitionTarget] = useState<{
    status: string;
    label: string;
    requiresNote: boolean;
    prompt: string;
    tone: "default" | "destructive";
  } | null>(null);
  const [transitionNote, setTransitionNote] = useState("");
  const [transitionError, setTransitionError] = useState<string | null>(null);
  const [transitioning, setTransitioning] = useState(false);

  // Photo upload modal state
  const [photoTicket, setPhotoTicket] = useState<TicketRecord | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Claiming loading state per ticket
  const [claimingTicketId, setClaimingTicketId] = useState<string | null>(null);

  async function loadDashboard() {
    try {
      setLoading(true);
      setError(null);
      const res = await apiFetch("/api/worker/dashboard");
      if (!res.ok) {
        if (res.status === 403) {
          setError("Access restricted. This dashboard is only available for maintenance workers.");
        } else {
          setError("Unable to load worker dashboard. Please try again.");
        }
        return;
      }
      const dashboardData = (await res.json()) as WorkerDashboardData;
      setData(dashboardData);
    } catch {
      setError("Network error loading dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  // Claim ticket handler
  async function handleClaim(ticket: TicketRecord) {
    setClaimingTicketId(ticket.id);
    try {
      await ensureCsrfCookie();
      const res = await apiFetch(`/api/worker/tickets/${ticket.id}/claim`, {
        method: "POST",
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        notify({
          title: "Claim Failed",
          description: errorData?.message || "Could not claim this ticket. It may already be assigned.",
          tone: "error",
        });
        return;
      }
      notify({
        title: "Ticket Claimed",
        description: `Ticket #${ticket.id} (${ticket.category}) is now assigned to you.`,
        tone: "success",
      });
      await loadDashboard();
    } catch {
      notify({
        title: "Error",
        description: "An unexpected error occurred while claiming the ticket.",
        tone: "error",
      });
    } finally {

      setClaimingTicketId(null);
    }
  }

  // Quick Start Work handler
  async function handleQuickStart(ticket: TicketRecord) {
    setTransitioning(true);
    try {
      await ensureCsrfCookie();
      const res = await apiFetch(`/api/tickets/${ticket.id}/transitions`, {
        method: "POST",
        body: JSON.stringify({ targetStatus: "IN_PROGRESS" }),
      });
      if (!res.ok) {
        notify({
          title: "Update Failed",
          description: "Could not start work on this ticket.",
          tone: "error",
        });
        return;
      }
      notify({
        title: "Work Started",
        description: `Ticket #${ticket.id} is now In Progress.`,
        tone: "success",
      });
      await loadDashboard();
    } catch {
      notify({
        title: "Error",
        description: "Failed to update ticket status.",
        tone: "error",
      });
    } finally {

      setTransitioning(false);
    }
  }

  // Execute custom transition
  async function handleExecuteTransition() {
    if (!transitionTicket || !transitionTarget) return;

    if (transitionTarget.requiresNote && transitionNote.trim().length === 0) {
      setTransitionError("Please enter a note explaining this update.");
      return;
    }

    setTransitioning(true);
    setTransitionError(null);
    try {
      await ensureCsrfCookie();
      const res = await apiFetch(`/api/tickets/${transitionTicket.id}/transitions`, {
        method: "POST",
        body: JSON.stringify({
          targetStatus: transitionTarget.status,
          note: transitionNote.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        setTransitionError(errorData?.message || `Could not update ticket to ${transitionTarget.label}.`);
        return;
      }

      notify({
        title: "Status Updated",
        description: `Ticket #${transitionTicket.id} updated to ${transitionTarget.label}.`,
        tone: "success",
      });
      setTransitionTicket(null);
      setTransitionTarget(null);
      setTransitionNote("");
      await loadDashboard();
    } catch {
      setTransitionError("A network error occurred while updating status.");
    } finally {
      setTransitioning(false);
    }
  }

  // Handle photo upload
  async function handlePhotoSubmit() {
    if (!photoTicket || !photoFile) {
      setPhotoError("Please select an image file to upload.");
      return;
    }

    if (!photoFile.type.startsWith("image/")) {
      setPhotoError("Only image files (JPEG, PNG, WEBP) are allowed.");
      return;
    }

    if (photoFile.size > 5 * 1024 * 1024) {
      setPhotoError("Image size must be 5 MB or less.");
      return;
    }

    setPhotoUploading(true);
    setPhotoError(null);
    try {
      await ensureCsrfCookie();
      const formData = new FormData();
      formData.append("file", photoFile);

      const res = await apiFetch(`/api/tickets/${photoTicket.id}/attachments`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        setPhotoError(errorData?.message || "Failed to upload photo. Please try again.");
        return;
      }

      notify({
        title: "Photo Uploaded",
        description: `Proof of work image attached to Ticket #${photoTicket.id}.`,
        tone: "success",
      });
      setPhotoTicket(null);
      setPhotoFile(null);
      setPhotoPreview(null);
      await loadDashboard();
    } catch {
      setPhotoError("Network error while uploading photo.");
    } finally {
      setPhotoUploading(false);
    }
  }

  if (loading && data === null) {
    return <LoadingState label="Loading maintenance task queues and dashboard..." />;
  }

  if (error && data === null) {
    return <ErrorState title="Cannot load dashboard" description={error} onRetry={() => void loadDashboard()} />;
  }

  if (data === null) {
    return null;
  }

  const summary = data.summary || {
    assigned: 0,
    inProgress: 0,
    awaitingParts: 0,
    escalated: 0,
    availableToClaim: 0,
    quickFixCount: 0,
    resolved: 0,
    totalManaged: 0,
  };
  const activeWorkTickets = Array.isArray(data.assignedTickets) ? data.assignedTickets : [];
  const quickFixTickets = Array.isArray(data.quickFixTickets) ? data.quickFixTickets : [];
  const onHoldTickets = Array.isArray(data.onHoldTickets) ? data.onHoldTickets : [];
  const claimableTickets = Array.isArray(data.availableToClaim) ? data.availableToClaim : [];
  const historyTickets = Array.isArray(data.recentHistory) ? data.recentHistory : [];

  // Active list selection
  const currentList =
    activeTab === "active"
      ? activeWorkTickets
      : activeTab === "quickfix"
      ? quickFixTickets
      : activeTab === "on_hold"
      ? onHoldTickets
      : activeTab === "available"
      ? claimableTickets
      : historyTickets;

  return (
    <div className="space-y-8">
      {/* Collegiate Field Operations Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-r from-card via-card to-primary/5 p-6 shadow-xs sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary shadow-xs mb-3">
          <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>CAMPUS FACILITIES &amp; FIELD OPERATIONS · MAINTENANCE TECHNICIAN</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Technician Field Operations &amp; Task Dispatch
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Claim unassigned work orders, fast-track QuickFix classroom requests, track equipment repair progress,
          and record resolution documentation.
        </p>
      </div>

      {/* Metrics Summary Row */}
      <section aria-label="Maintenance Metrics Overview">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {/* Active Work Orders */}
          <button
            type="button"
            onClick={() => setActiveTab("active")}
            className={`group flex flex-col items-start rounded-xl border p-4 text-left transition-all duration-200 ${
              activeTab === "active"
                ? "border-primary bg-primary/10 ring-2 ring-primary/20 shadow-xs"
                : "border-border/80 bg-card hover:border-primary/40 hover:bg-muted/40 hover:shadow-2xs"
            }`}
          >
            <div className="flex w-full items-center justify-between text-muted-foreground">
              <span className="text-xs font-semibold uppercase tracking-wider">Active Work</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Wrench className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
              {summary.assigned + summary.inProgress}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {summary.assigned} assigned · {summary.inProgress} in progress
            </p>
          </button>

          {/* QuickFix Requests */}
          <button
            type="button"
            onClick={() => setActiveTab("quickfix")}
            className={`group flex flex-col items-start rounded-xl border p-4 text-left transition-all duration-200 ${
              activeTab === "quickfix"
                ? "border-amber-500/80 bg-amber-500/10 ring-2 ring-amber-500/20 shadow-xs"
                : "border-border/80 bg-card hover:border-amber-500/40 hover:bg-muted/40 hover:shadow-2xs"
            }`}
          >
            <div className="flex w-full items-center justify-between text-muted-foreground">
              <span className="text-xs font-semibold uppercase tracking-wider">QuickFix</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <QrCode className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-foreground group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
              {summary.quickFixCount}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">Rapid-response queue</p>
          </button>

          {/* On Hold / Support */}
          <button
            type="button"
            onClick={() => setActiveTab("on_hold")}
            className={`group flex flex-col items-start rounded-xl border p-4 text-left transition-all duration-200 ${
              activeTab === "on_hold"
                ? "border-orange-500/80 bg-orange-500/10 ring-2 ring-orange-500/20 shadow-xs"
                : "border-border/80 bg-card hover:border-orange-500/40 hover:bg-muted/40 hover:shadow-2xs"
            }`}
          >
            <div className="flex w-full items-center justify-between text-muted-foreground">
              <span className="text-xs font-semibold uppercase tracking-wider">On Hold</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400">
                <PauseCircle className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-foreground group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
              {summary.awaitingParts + summary.escalated}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {summary.awaitingParts} parts · {summary.escalated} escalated
            </p>
          </button>

          {/* Available to Claim */}
          <button
            type="button"
            onClick={() => setActiveTab("available")}
            className={`group flex flex-col items-start rounded-xl border p-4 text-left transition-all duration-200 ${
              activeTab === "available"
                ? "border-emerald-500/80 bg-emerald-500/10 ring-2 ring-emerald-500/20 shadow-xs"
                : "border-border/80 bg-card hover:border-emerald-500/40 hover:bg-muted/40 hover:shadow-2xs"
            }`}
          >
            <div className="flex w-full items-center justify-between text-muted-foreground">
              <span className="text-xs font-semibold uppercase tracking-wider">Claimable</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Sparkles className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
              {summary.availableToClaim}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">Ready to be picked up</p>
          </button>

          {/* Resolved History */}
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`group col-span-2 sm:col-span-1 flex flex-col items-start rounded-xl border p-4 text-left transition-all duration-200 ${
              activeTab === "history"
                ? "border-blue-500/80 bg-blue-500/10 ring-2 ring-blue-500/20 shadow-xs"
                : "border-border/80 bg-card hover:border-blue-500/40 hover:bg-muted/40 hover:shadow-2xs"
            }`}
          >
            <div className="flex w-full items-center justify-between text-muted-foreground">
              <span className="text-xs font-semibold uppercase tracking-wider">Resolved</span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              {summary.resolved}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">Completed repairs</p>
          </button>
        </div>
      </section>

      {/* Queue Tabs Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={activeTab === "active" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab("active")}
            className="gap-1.5"
          >
            <Wrench className="h-3.5 w-3.5" />
            Active Work ({activeWorkTickets.length})
          </Button>

          <Button
            type="button"
            variant={activeTab === "quickfix" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab("quickfix")}
            className="gap-1.5"
          >
            <QrCode className="h-3.5 w-3.5" />
            QuickFix ({quickFixTickets.length})
          </Button>

          <Button
            type="button"
            variant={activeTab === "on_hold" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab("on_hold")}
            className="gap-1.5"
          >
            <Clock className="h-3.5 w-3.5" />
            On Hold / Support ({onHoldTickets.length})
          </Button>

          <Button
            type="button"
            variant={activeTab === "available" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab("available")}
            className="gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Available to Claim ({claimableTickets.length})
          </Button>

          <Button
            type="button"
            variant={activeTab === "history" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab("history")}
            className="gap-1.5"
          >
            <PackageCheck className="h-3.5 w-3.5" />
            History ({historyTickets.length})
          </Button>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void loadDashboard()}
          disabled={loading}
          className="gap-1 text-xs text-muted-foreground"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Queue Content List */}
      <section aria-labelledby="queue-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="queue-heading" className="font-heading text-lg font-semibold text-foreground">
            {activeTab === "active" && "Your Assigned Work Orders"}
            {activeTab === "quickfix" && "QuickFix Fast-Track Queue"}
            {activeTab === "on_hold" && "Tickets Awaiting Parts or Escalation"}
            {activeTab === "available" && "Open Tickets Available to Claim"}
            {activeTab === "history" && "Recently Resolved Work Orders"}
          </h2>
          <span className="text-xs text-muted-foreground">{currentList.length} tickets</span>
        </div>

        {currentList.length === 0 ? (
          <EmptyState
            title={
              activeTab === "active"
                ? "No active work orders"
                : activeTab === "quickfix"
                ? "No QuickFix requests"
                : activeTab === "on_hold"
                ? "No tickets on hold"
                : activeTab === "available"
                ? "No open tickets to claim"
                : "No completed work history yet"
            }
            description={
              activeTab === "active"
                ? "You currently have no tickets assigned to you in progress. Check the Available to Claim tab to accept new work."
                : activeTab === "quickfix"
                ? "No urgent QuickFix tasks are pending. Regular maintenance tickets remain in their respective queues."
                : activeTab === "on_hold"
                ? "None of your assigned tickets are currently waiting for replacement parts or escalation."
                : activeTab === "available"
                ? "All approved maintenance tickets have already been claimed or assigned."
                : "Work tickets you resolve will appear here as your completed work history."
            }
            action={
              activeTab === "active" && claimableTickets.length > 0 ? (
                <Button type="button" onClick={() => setActiveTab("available")}>
                  Browse {claimableTickets.length} Available Tickets
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-3.5">
            {currentList.map((ticket) => {
              const isAssignedToMe = ticket.assignedWorkerId !== null;
              const isClaimable =
                ticket.status === "APPROVED" ||
                (ticket.status === "SUBMITTED" && ticket.channel === "QUICKFIX");

              return (
                <div
                  key={ticket.id}
                  className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs transition-shadow hover:shadow-sm space-y-3.5"
                >
                  {/* Ticket Header */}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-primary uppercase tracking-wide">
                          #{ticket.id}
                        </span>
                        <span className="text-muted-foreground">·</span>
                        <span className="text-sm font-semibold text-foreground">
                          {ticket.category}
                        </span>
                        {ticket.channel === "QUICKFIX" && (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            <QrCode className="h-3 w-3" /> QuickFix
                          </span>
                        )}
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            ticket.priority === "HIGH"
                              ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                              : ticket.priority === "MEDIUM"
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              : "bg-slate-500/15 text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {ticket.priority}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-muted-foreground">
                        Classroom <strong>{ticket.classroomCode}</strong> · {ticket.classroomLabel}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {isTicketStatus(ticket.status) ? (
                        <StatusBadge status={ticket.status as TicketStatus} />
                      ) : (
                        <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium">
                          {ticket.status}
                        </span>
                      )}
                      <span className="text-[11px] text-muted-foreground">
                        {formatRelativeTime(ticket.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* Academic Context / Section & Asset Details */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground border border-border/40">
                    {ticket.departmentName && (
                      <span><strong>Dept:</strong> {ticket.departmentName}</span>
                    )}
                    {ticket.sectionName && (
                      <span><strong>Section:</strong> {ticket.sectionName}{ticket.yearLabel ? ` (${ticket.yearLabel})` : ""}</span>
                    )}
                    {ticket.assetIdentifier && (
                      <span className="flex items-center gap-1">
                        <strong>Asset:</strong>
                        <span className="font-mono font-medium text-foreground bg-accent/60 px-1.5 py-0.2 rounded">
                          {ticket.assetIdentifier}
                        </span>
                        {ticket.assetType ? `(${ticket.assetType})` : ""}
                      </span>
                    )}
                  </div>

                  {/* Description excerpt */}
                  <p className="text-sm text-foreground/90 whitespace-pre-line">
                    {ticket.description}
                  </p>

                  {/* Attachments preview count if any */}
                  {ticket.attachments && ticket.attachments.length > 0 && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Camera className="h-3.5 w-3.5" />
                      <span>{ticket.attachments.length} attachment{ticket.attachments.length > 1 ? "s" : ""}</span>
                    </div>
                  )}

                  {/* Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-border/60">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Available/Claimable Ticket Actions */}
                      {activeTab === "available" && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={claimingTicketId === ticket.id}
                          onClick={() => void handleClaim(ticket)}
                          className="gap-1.5"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          {claimingTicketId === ticket.id ? "Claiming…" : "Claim Ticket"}
                        </Button>
                      )}

                      {/* Active Ticket Actions */}
                      {activeTab === "active" && (
                        <>
                          {ticket.status === "ASSIGNED" && (
                            <Button
                              type="button"
                              size="sm"
                              disabled={transitioning}
                              onClick={() => void handleQuickStart(ticket)}
                              className="gap-1.5"
                            >
                              <Play className="h-3.5 w-3.5" />
                              Start Work
                            </Button>
                          )}

                          {ticket.status === "IN_PROGRESS" && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="default"
                                onClick={() => {
                                  setTransitionTicket(ticket);
                                  setTransitionTarget({
                                    status: "RESOLVED",
                                    label: "Mark Resolved",
                                    requiresNote: true,
                                    prompt: "Describe the repairs performed to resolve this issue:",
                                    tone: "default",
                                  });
                                  setTransitionNote("");
                                  setTransitionError(null);
                                }}
                                className="gap-1.5"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Mark Resolved
                              </Button>

                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setTransitionTicket(ticket);
                                  setTransitionTarget({
                                    status: "AWAITING_PARTS",
                                    label: "Hold for Parts",
                                    requiresNote: true,
                                    prompt: "Specify the required parts or materials needed:",
                                    tone: "default",
                                  });
                                  setTransitionNote("");
                                  setTransitionError(null);
                                }}
                                className="gap-1.5"
                              >
                                <PauseCircle className="h-3.5 w-3.5" />
                                Hold for Parts
                              </Button>

                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setTransitionTicket(ticket);
                                  setTransitionTarget({
                                    status: "ESCALATED",
                                    label: "Escalate Issue",
                                    requiresNote: true,
                                    prompt: "Reason for escalating to engineering/admin:",
                                    tone: "destructive",
                                  });
                                  setTransitionNote("");
                                  setTransitionError(null);
                                }}
                                className="gap-1.5 text-destructive hover:bg-destructive/10"
                              >
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Escalate
                              </Button>

                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setPhotoTicket(ticket);
                                  setPhotoFile(null);
                                  setPhotoPreview(null);
                                  setPhotoError(null);
                                }}
                                className="gap-1.5"
                              >
                                <Camera className="h-3.5 w-3.5" />
                                Add Photo
                              </Button>
                            </>
                          )}
                        </>
                      )}

                      {/* On Hold Queue Actions */}
                      {activeTab === "on_hold" && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            disabled={transitioning}
                            onClick={() => void handleQuickStart(ticket)}
                            className="gap-1.5"
                          >
                            <Play className="h-3.5 w-3.5" />
                            Resume Work
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant="default"
                            onClick={() => {
                              setTransitionTicket(ticket);
                              setTransitionTarget({
                                status: "RESOLVED",
                                label: "Mark Resolved",
                                requiresNote: true,
                                prompt: "Describe the repairs performed to resolve this issue:",
                                tone: "default",
                              });
                              setTransitionNote("");
                              setTransitionError(null);
                            }}
                            className="gap-1.5"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Mark Resolved
                          </Button>
                        </>
                      )}

                      {/* QuickFix Queue Actions */}
                      {activeTab === "quickfix" && (
                        <>
                          {isClaimable && (
                            <Button
                              type="button"
                              size="sm"
                              disabled={claimingTicketId === ticket.id}
                              onClick={() => void handleClaim(ticket)}
                              className="gap-1.5"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              {claimingTicketId === ticket.id ? "Claiming…" : "Claim QuickFix"}
                            </Button>
                          )}
                          {ticket.status === "ASSIGNED" && (
                            <Button
                              type="button"
                              size="sm"
                              disabled={transitioning}
                              onClick={() => void handleQuickStart(ticket)}
                              className="gap-1.5"
                            >
                              <Play className="h-3.5 w-3.5" />
                              Start Work
                            </Button>
                          )}
                          {ticket.status === "IN_PROGRESS" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="default"
                              onClick={() => {
                                setTransitionTicket(ticket);
                                setTransitionTarget({
                                  status: "RESOLVED",
                                  label: "Mark Resolved",
                                  requiresNote: true,
                                  prompt: "Describe the repairs performed to resolve this issue:",
                                  tone: "default",
                                });
                                setTransitionNote("");
                                setTransitionError(null);
                              }}
                              className="gap-1.5"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark Resolved
                            </Button>
                          )}
                        </>
                      )}
                    </div>

                    <ButtonLink
                      href={`/app/tickets/${ticket.id}`}
                      variant="ghost"
                      size="sm"
                      className="gap-1 text-xs text-muted-foreground"
                    >
                      <span>View Details</span>
                      <ExternalLink className="h-3 w-3" />
                    </ButtonLink>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Status Transition Dialog (Resolve, Hold for Parts, Escalate) */}
      {transitionTicket && transitionTarget && (
        <ConfirmationDialog
          open={Boolean(transitionTicket && transitionTarget)}
          onOpenChange={(open) => {
            if (!open) {
              setTransitionTicket(null);
              setTransitionTarget(null);
              setTransitionNote("");
              setTransitionError(null);
            }
          }}
          title={transitionTarget.label}
          description={`Update status of Ticket #${transitionTicket.id} to ${transitionTarget.label}.`}
          confirmLabel={transitionTarget.label}
          tone={transitionTarget.tone}
          isConfirming={transitioning}
          onConfirm={() => void handleExecuteTransition()}
        >
          <div className="mt-3 space-y-2">
            <Field
              id="worker-transition-note"
              label="Repair Notes / Reason"
              hint={transitionTarget.prompt}
            >
              <Textarea
                id="worker-transition-note"
                required={transitionTarget.requiresNote}
                maxLength={4000}
                rows={3}
                value={transitionNote}
                onChange={(e) => setTransitionNote(e.target.value)}
                placeholder={transitionTarget.prompt}
                className="text-sm"
              />
            </Field>

            {transitionError && (
              <div className="flex items-center gap-2 text-xs text-destructive">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{transitionError}</span>
              </div>
            )}
          </div>
        </ConfirmationDialog>
      )}

      {/* Photo Upload Dialog */}
      {photoTicket && (
        <ConfirmationDialog
          open={Boolean(photoTicket)}
          onOpenChange={(open) => {
            if (!open) {
              setPhotoTicket(null);
              setPhotoFile(null);
              setPhotoPreview(null);
              setPhotoError(null);
            }
          }}
          title="Upload Repair Photo"
          description={`Attach an image to Ticket #${photoTicket.id} documenting repair progress or completion.`}
          confirmLabel="Upload Photo"
          tone="default"
          isConfirming={photoUploading}
          onConfirm={() => void handlePhotoSubmit()}
        >
          <div className="mt-3 space-y-3">
            <div className="space-y-1">
              <label htmlFor="photo-file" className="block text-xs font-medium text-foreground">
                Select Photo (JPEG, PNG, WEBP · max 5 MB)
              </label>
              <input
                id="photo-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setPhotoFile(file);
                  setPhotoError(null);
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = () => setPhotoPreview(reader.result as string);
                    reader.readAsDataURL(file);
                  } else {
                    setPhotoPreview(null);
                  }
                }}
                className="block w-full text-xs text-muted-foreground file:mr-2 file:rounded file:border-0 file:bg-primary file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-primary-foreground hover:file:bg-primary/90"
              />
            </div>

            {photoPreview && (
              <div className="relative overflow-hidden rounded-lg border border-border bg-muted/20">
                <Image
                  src={photoPreview}
                  alt="Preview"
                  width={300}
                  height={180}
                  unoptimized
                  className="h-36 w-full object-cover"
                />
              </div>
            )}

            {photoError && (
              <div className="flex items-center gap-2 text-xs text-destructive">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{photoError}</span>
              </div>
            )}
          </div>
        </ConfirmationDialog>
      )}
    </div>
  );
}
