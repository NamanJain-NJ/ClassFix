"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Filter,
  Flame,
  History,
  MessageSquare,
  Play,
  RefreshCw,
  Sparkles,
  UserCheck,
  HardHat,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmationDialog } from "@/components/feedback/confirmation-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { ReportIssuePanel } from "@/components/tickets/report-issue-panel";
import { useLiveRefresh } from "@/lib/hooks/use-live-refresh";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { notify } from "@/lib/notify";
import { AVAILABILITY_LABELS, type WorkerAvailability } from "@/lib/worker/professions";
import {
  type QuickFixRequestRecord,
  type QuickFixStatus,
  type ReviewQuickFixPayload,
  type ResolveQuickFixPayload,
  type VerifyQuickFixPayload,
  QUICKFIX_STATUS_CONFIG,
} from "@/lib/quickfix/types";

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

interface QuickFixPanelProps {
  userRole: "CR" | "MAINTENANCE_WORKER" | "ADMIN";
  currentUserId?: string;
  maintenanceCoordinator?: boolean;
  maintenanceDispatchActive?: boolean;
}

export function QuickFixPanel({
  userRole, currentUserId, maintenanceCoordinator = false, maintenanceDispatchActive = false,
}: QuickFixPanelProps) {
  // CR view tabs: "requests" | "new"
  const [crTab, setCrTab] = useState<"requests" | "new">("requests");

  // Filter for staff/admin: "ALL" | QuickFixStatus
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [requests, setRequests] = useState<QuickFixRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedRequestId, setExpandedRequestId] = useState<number | null>(null);

  // Review modal state (staff/admin)
  const [reviewItem, setReviewItem] = useState<QuickFixRequestRecord | null>(null);
  const [reviewAction, setReviewAction] = useState<"ACCEPT" | "DECLINE" | "ESCALATE">("ACCEPT");
  const [reviewReason, setReviewReason] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const [reviewWorkerId, setReviewWorkerId] = useState("");
  const [dispatchWorkers, setDispatchWorkers] = useState<{
    id: string; displayName: string; profession: string | null; workerAvailability: WorkerAvailability;
  }[]>([]);

  useEffect(() => {
    if (!maintenanceCoordinator || !reviewItem) return;
    const controller = new AbortController();
    void apiFetch("/api/worker/dispatch/workers", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const workers = await response.json();
        if (!controller.signal.aborted && Array.isArray(workers)) setDispatchWorkers(workers);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [reviewItem, maintenanceCoordinator]);

  // Start work state
  const [startingId, setStartingId] = useState<number | null>(null);

  // Resolve modal state (worker)
  const [resolveItem, setResolveItem] = useState<QuickFixRequestRecord | null>(null);
  const [resolveNote, setResolveNote] = useState("");
  const [resolveLoading, setResolveLoading] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);

  // Verify modal state (CR)
  const [verifyItem, setVerifyItem] = useState<QuickFixRequestRecord | null>(null);
  const [verifyConfirmed, setVerifyConfirmed] = useState(true);
  const [verifyNote, setVerifyNote] = useState("");
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const loadRequests = useCallback(async (signal?: AbortSignal) => {
    try {
      if (!signal) setLoading(true);
      const res = await apiFetch("/api/quickfix/requests", { signal });
      if (signal?.aborted) return;
      if (!res.ok) {
        setError(res.status === 403
          ? "You do not have access to view QuickFix requests."
          : "Failed to load QuickFix requests. Please try again.");
        return;
      }
      const data = (await res.json()) as QuickFixRequestRecord[];
      if (!signal?.aborted) {
        setRequests(data);
        setError(null);
      }
    } catch {
      if (!signal?.aborted) setError("Network error while loading QuickFix requests.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadRequests(controller.signal);
    return () => controller.abort();
  }, [loadRequests]);

  useLiveRefresh(loadRequests, {
    paused: loading || Boolean(reviewItem || resolveItem || verifyItem || startingId),
    intervalMs: 10_000,
  });

  // Review handler (ACCEPT / DECLINE / ESCALATE)
  async function handleReviewSubmit() {
    if (!reviewItem) return;
    if (maintenanceCoordinator && reviewAction === "ACCEPT" && !reviewWorkerId) {
      setReviewError("Select a technician before assigning this request.");
      return;
    }
    if ((reviewAction === "DECLINE" || reviewAction === "ESCALATE") && !reviewReason.trim()) {
      setReviewError(`A reason is required to ${reviewAction.toLowerCase()} this request.`);
      return;
    }

    try {
      setReviewLoading(true);
      setReviewError(null);
      await ensureCsrfCookie();

      const payload: ReviewQuickFixPayload = {
        action: reviewAction,
        reason: reviewReason.trim() || undefined,
        workerId: reviewAction === "ACCEPT" && reviewWorkerId ? reviewWorkerId : undefined,
      };

      const res = await apiFetch(`/api/quickfix/requests/${reviewItem.id}/review`, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setReviewError(err?.message || "Failed to process review action.");
        return;
      }

      notify({
        title: `QuickFix ${reviewAction === "ACCEPT" ? "Accepted" : reviewAction === "DECLINE" ? "Declined" : "Escalated"}`,
        description: `Ticket #${reviewItem.ticketId} updated successfully.`,
        tone: reviewAction === "ACCEPT" ? "success" : "info",
      });

      setReviewItem(null);
      setReviewReason("");
      void loadRequests();
    } catch {
      setReviewError("Network error during review submission.");
    } finally {
      setReviewLoading(false);
    }
  }

  // Start work handler
  async function handleStartWork(req: QuickFixRequestRecord) {
    try {
      setStartingId(req.id);
      await ensureCsrfCookie();

      const res = await apiFetch(`/api/quickfix/requests/${req.id}/start`, {
        method: "POST",
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        notify({
          title: "Could not start work",
          description: err?.message || "Error starting QuickFix repair.",
          tone: "error",
        });
        return;
      }

      notify({
        title: "Work Started",
        description: `Ticket #${req.ticketId} is now in progress.`,
        tone: "success",
      });

      void loadRequests();
    } catch {
      notify({
        title: "Error",
        description: "Network error while starting work.",
        tone: "error",
      });
    } finally {
      setStartingId(null);
    }
  }

  // Resolve handler
  async function handleResolveSubmit() {
    if (!resolveItem) return;
    if (!resolveNote.trim()) {
      setResolveError("A note detailing the resolution is required.");
      return;
    }

    try {
      setResolveLoading(true);
      setResolveError(null);
      await ensureCsrfCookie();

      const payload: ResolveQuickFixPayload = {
        note: resolveNote.trim(),
      };

      const res = await apiFetch(`/api/quickfix/requests/${resolveItem.id}/resolve`, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setResolveError(err?.message || "Failed to mark QuickFix as resolved.");
        return;
      }

      notify({
        title: "QuickFix Resolved",
        description: `Ticket #${resolveItem.ticketId} is now pending CR verification.`,
        tone: "success",
      });

      setResolveItem(null);
      setResolveNote("");
      void loadRequests();
    } catch {
      setResolveError("Network error while submitting resolution.");
    } finally {
      setResolveLoading(false);
    }
  }

  // Verify handler (CR)
  async function handleVerifySubmit() {
    if (!verifyItem) return;
    if (!verifyConfirmed && !verifyNote.trim()) {
      setVerifyError("A reason is required when rejecting a resolution.");
      return;
    }

    try {
      setVerifyLoading(true);
      setVerifyError(null);
      await ensureCsrfCookie();

      const payload: VerifyQuickFixPayload = {
        confirmed: verifyConfirmed,
        note: verifyNote.trim() || undefined,
      };

      const res = await apiFetch(`/api/quickfix/requests/${verifyItem.id}/verify`, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setVerifyError(err?.message || "Failed to verify QuickFix resolution.");
        return;
      }

      notify({
        title: verifyConfirmed ? "Resolution Verified" : "Ticket Escalated",
        description: verifyConfirmed
          ? `Ticket #${verifyItem.ticketId} marked as verified and completed.`
          : `Ticket #${verifyItem.ticketId} returned to regular maintenance queue.`,
        tone: verifyConfirmed ? "success" : "info",
      });

      setVerifyItem(null);
      setVerifyNote("");
      void loadRequests();
    } catch {
      setVerifyError("Network error during resolution verification.");
    } finally {
      setVerifyLoading(false);
    }
  }

  // Counts for staff filter
  const counts = {
    ALL: requests.length,
    REQUESTED: requests.filter((r) => r.status === "REQUESTED").length,
    ACCEPTED: requests.filter((r) => r.status === "ACCEPTED").length,
    IN_PROGRESS: requests.filter((r) => r.status === "IN_PROGRESS").length,
    RESOLVED: requests.filter((r) => r.status === "RESOLVED").length,
    DECLINED: requests.filter((r) => r.status === "DECLINED" || r.status === "ESCALATED").length,
  };

  const displayedRequests =
    userRole === "CR"
      ? requests
      : statusFilter === "ALL"
        ? requests
        : statusFilter === "DECLINED"
          ? requests.filter((r) => r.status === "DECLINED" || r.status === "ESCALATED")
          : requests.filter((r) => r.status === statusFilter);

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="rounded-xl border border-amber-600/25 bg-amber-500/8 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-200">
              <Sparkles className="h-3.5 w-3.5" />
              QuickFix Rapid Response
            </div>
            <h2 className="font-heading text-lg font-bold text-foreground sm:text-xl">
              Classroom QuickFix Workflow
            </h2>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Rapid handling for minor equipment issues (smartboards, projector cables, electrical switches, and fixtures).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadRequests()}
              disabled={loading}
              className="gap-1.5 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>

            {userRole === "CR" && (
              <div className="flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
                <button
                  type="button"
                  aria-pressed={crTab === "requests"}
                  onClick={() => setCrTab("requests")}
                  className={`rounded-md px-3 py-1 font-medium transition-colors ${
                    crTab === "requests" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  My Requests ({requests.length})
                </button>
                <button
                  type="button"
                  aria-pressed={crTab === "new"}
                  onClick={() => setCrTab("new")}
                  className={`rounded-md px-3 py-1 font-medium transition-colors ${
                    crTab === "new" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Submit QuickFix
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* CR: New QuickFix Tab */}
      {userRole === "CR" && crTab === "new" && (
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-card p-4">
            <h3 className="font-heading text-sm font-semibold text-foreground">
              Submit a QuickFix Ticket
            </h3>
            <p className="text-xs text-muted-foreground">
              Only institution-approved quick-fix categories for your registered classrooms are listed below.
            </p>
          </div>
          <ReportIssuePanel channel="QUICKFIX" />
        </div>
      )}

      {/* Staff & Admin Filters */}
      {userRole !== "CR" && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
          <span className="text-xs font-semibold text-muted-foreground mr-1 flex items-center gap-1">
            <Filter className="h-3 w-3" /> Queue:
          </span>
          {[
            { id: "ALL", label: "All Requests", count: counts.ALL },
            { id: "REQUESTED", label: "Pending Review", count: counts.REQUESTED },
            { id: "ACCEPTED", label: "Ready to Start", count: counts.ACCEPTED },
            { id: "IN_PROGRESS", label: "In Progress", count: counts.IN_PROGRESS },
            { id: "RESOLVED", label: "Resolved", count: counts.RESOLVED },
            { id: "DECLINED", label: "Declined / Escalated", count: counts.DECLINED },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === tab.id
                  ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                  statusFilter === tab.id
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-muted-foreground/20 text-foreground"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Main Request List View */}
      {(! (userRole === "CR" && crTab === "new")) && (
        <>
          {loading && requests.length === 0 ? (
            <LoadingState label="Loading QuickFix workflow requests..." />
          ) : error ? (
            <ErrorState
              title="Failed to Load QuickFix Requests"
              description={error}
              onRetry={() => void loadRequests()}
            />
          ) : displayedRequests.length === 0 ? (
            <EmptyState
              title="No QuickFix Requests Found"
              description={
                userRole === "CR"
                  ? "You have not submitted any QuickFix requests for your assigned classrooms."
                  : statusFilter === "ALL"
                    ? "No QuickFix requests have been submitted yet."
                    : `There are currently no QuickFix requests in the '${statusFilter}' status.`
              }
              action={
                userRole === "CR" ? (
                  <Button size="sm" aria-pressed={crTab === "new"}
                  onClick={() => setCrTab("new")} className="gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    Submit QuickFix Request
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-4">
              {displayedRequests.map((req) => {
                const isExpanded = expandedRequestId === req.id;
                const statusMeta = QUICKFIX_STATUS_CONFIG[req.status] || {
                  label: req.status,
                  tone: "neutral",
                };

                return (
                  <Card key={req.id} className="transition-all hover:border-primary/40">
                    <CardHeader className="p-4 sm:p-5">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-primary">
                              QF #{req.id}
                            </span>
                            <span className="text-muted-foreground">·</span>
                            <Link
                              href={`/app/tickets/${req.ticketId}`}
                              className="text-xs font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1"
                            >
                              Ticket #{req.ticketId}
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                            <span className="text-muted-foreground">·</span>
                            <span className="text-xs font-medium text-foreground">
                              Room {req.classroomCode} ({req.classroomLabel})
                            </span>
                          </div>

                          <CardTitle className="text-base font-semibold text-foreground">
                            {req.ticketCategory}
                          </CardTitle>
                          <CardDescription className="text-xs sm:text-sm text-foreground/80 line-clamp-2">
                            {req.issueDescription}
                          </CardDescription>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider ${
                              statusMeta.tone === "warning"
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                                : statusMeta.tone === "info"
                                  ? "bg-blue-500/15 text-blue-700 dark:text-blue-400"
                                  : statusMeta.tone === "success"
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                                    : statusMeta.tone === "danger"
                                      ? "bg-red-500/15 text-red-700 dark:text-red-400"
                                      : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                      </div>

                      {/* Request metadata strip */}
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground border-t border-border/60 pt-2.5">
                        <div className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          <span>Requested {formatRelativeTime(req.requestedAt)}</span>
                          <span>by {req.requestedByName}</span>
                        </div>

                        {req.assignedWorkerName && (
                          <div className="flex items-center gap-1 text-primary">
                            <HardHat className="h-3.5 w-3.5" />
                            <span>Assigned: {req.assignedWorkerName}</span>
                          </div>
                        )}

                        {req.reviewedByName && (
                          <div className="flex items-center gap-1">
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>Reviewed by {req.reviewedByName}</span>
                          </div>
                        )}
                      </div>

                      {/* Review reason banner if declined or escalated */}
                      {(req.status === "DECLINED" || req.status === "ESCALATED") && req.reviewReason && (
                        <div className="mt-2.5 rounded-lg border border-red-500/20 bg-red-500/10 p-2.5 text-xs text-red-700 dark:text-red-300">
                          <span className="font-semibold">{req.status === "DECLINED" ? "Declined Reason:" : "Escalation Reason:"}</span>{" "}
                          {req.reviewReason}
                          <p className="mt-0.5 text-[11px] opacity-85">
                            Ticket has been transferred to standard maintenance queue.
                          </p>
                        </div>
                      )}

                      {/* Resolution notes banner */}
                      {req.resolvedAt && req.resolutionNote && (
                        <div className="mt-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Resolution Notes:
                          </div>
                          <p className="mt-1">{req.resolutionNote}</p>
                          {req.verifiedByName && (
                            <p className="mt-1 font-medium text-[11px]">
                              Verified by CR: {req.verifiedByName} on {formatWhen(req.verifiedAt)}
                              {req.verificationNote && ` ("${req.verificationNote}")`}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Action buttons row */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setExpandedRequestId(isExpanded ? null : req.id)}
                          className="gap-1.5 text-xs text-muted-foreground hover:text-foreground h-8"
                        >
                          <History className="h-3.5 w-3.5" />
                          {isExpanded ? "Hide History" : `History (${req.events.length})`}
                        </Button>

                        <div className="flex flex-wrap items-center gap-2">
                          {/* CR Actions: Verify Resolution */}
                          {userRole === "CR" && req.status === "RESOLVED" && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setVerifyItem(req);
                                  setVerifyConfirmed(false);
                                  setVerifyNote("");
                                  setVerifyError(null);
                                }}
                                className="gap-1 text-xs border-red-500/30 text-red-600 dark:text-red-300 hover:bg-red-500/10 dark:text-red-400 h-8"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Still Broken
                              </Button>

                              <Button
                                size="sm"
                                onClick={() => {
                                  setVerifyItem(req);
                                  setVerifyConfirmed(true);
                                  setVerifyNote("");
                                  setVerifyError(null);
                                }}
                                className="gap-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white h-8"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Confirm Fixed
                              </Button>
                            </>
                          )}

                          {/* Staff / Worker Review Actions on REQUESTED */}
                          {userRole === "MAINTENANCE_WORKER" && (maintenanceCoordinator || !maintenanceDispatchActive) && (req.status === "REQUESTED" || (maintenanceCoordinator && ["ACCEPTED", "IN_PROGRESS"].includes(req.status))) && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setReviewItem(req);
                                setReviewAction("ACCEPT");
                                setReviewWorkerId("");
                                setReviewReason("");
                                setReviewError(null);
                              }}
                              className="gap-1.5 text-xs h-8"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              {req.status === "IN_PROGRESS" ? "Reassign Technician" : "Review Request"}
                            </Button>
                          )}

                          {/* Staff / Worker Start Work on ACCEPTED */}
                          {userRole === "MAINTENANCE_WORKER" && !maintenanceCoordinator && req.status === "ACCEPTED" && ((req.assignedWorkerId == null && !maintenanceDispatchActive) || String(req.assignedWorkerId) === currentUserId) && (
                            <Button
                              size="sm"
                              onClick={() => void handleStartWork(req)}
                              disabled={startingId === req.id}
                              className="gap-1.5 text-xs h-8 bg-blue-600 hover:bg-blue-700 text-white"
                            >
                              <Play className="h-3.5 w-3.5" />
                              {startingId === req.id ? "Starting..." : "Start Repair"}
                            </Button>
                          )}

                          {/* Staff / Worker Resolve Work on IN_PROGRESS */}
                          {userRole === "MAINTENANCE_WORKER" && !maintenanceCoordinator && req.status === "IN_PROGRESS" && ((req.assignedWorkerId == null && !maintenanceDispatchActive) || String(req.assignedWorkerId) === currentUserId) && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setResolveItem(req);
                                setResolveNote("");
                                setResolveError(null);
                              }}
                              className="gap-1.5 text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Submit Resolution
                            </Button>
                          )}

                          <ButtonLink
                            href={`/app/tickets/${req.ticketId}`}
                            variant="outline"
                            size="sm"
                            className="gap-1 text-xs h-8"
                          >
                            View Ticket
                            <ArrowRight className="h-3 w-3" />
                          </ButtonLink>
                        </div>
                      </div>
                    </CardHeader>

                    {/* Expandable History and Audit Event Log */}
                    {isExpanded && (
                      <CardContent className="border-t border-border bg-muted/20 p-4 sm:p-5">
                        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                          QuickFix Event Timeline & Audit Log
                        </h4>

                        {req.events.length === 0 ? (
                          <p className="text-xs text-muted-foreground">No events recorded yet.</p>
                        ) : (
                          <div className="space-y-3 relative before:absolute before:inset-0 before:left-2.5 before:w-0.5 before:bg-border">
                            {req.events.map((ev) => (
                              <div key={ev.id} className="relative flex items-start gap-3 pl-6">
                                <div className="absolute left-1.5 top-1.5 h-2.5 w-2.5 -translate-x-1/2 rounded-full border border-primary bg-background" />
                                <div className="flex-1 rounded-lg border border-border/70 bg-card p-3 text-xs space-y-1">
                                  <div className="flex flex-wrap items-center justify-between gap-1">
                                    <div className="font-semibold text-foreground">
                                      {ev.fromStatus ? `${ev.fromStatus} → ` : ""}
                                      <span className="text-primary">{ev.toStatus}</span>
                                    </div>
                                    <span className="text-[11px] text-muted-foreground">
                                      {formatWhen(ev.createdAt)}
                                    </span>
                                  </div>
                                  <p className="text-muted-foreground">
                                    Actor: <span className="font-medium text-foreground">{ev.actorName}</span> ({ev.actorRole})
                                  </p>
                                  {ev.note && (
                                    <p className="mt-1 rounded bg-muted/60 p-2 text-foreground italic border-l-2 border-primary/50">
                                      &quot;{ev.note}&quot;
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Review Modal (Staff / Admin) */}
      {reviewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-lg font-semibold text-foreground">
                Review QuickFix Request #{reviewItem.id}
              </h3>
              <button
                type="button"
                onClick={() => setReviewItem(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-muted-foreground">
              Ticket #{reviewItem.ticketId} · Room {reviewItem.classroomCode} · {reviewItem.ticketCategory}
            </p>

            <div className="space-y-3">
              <label className="text-xs font-semibold text-foreground block">
                Review Decision
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setReviewAction("ACCEPT")}
                  className={`rounded-lg border p-2.5 text-center text-xs font-semibold transition-all ${
                    reviewAction === "ACCEPT"
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "border-border bg-card text-muted-foreground hover:border-border/80"
                  }`}
                >
                  Accept
                </button>
                <button
                  type="button"
                  disabled={reviewItem.status === "IN_PROGRESS"}
                  onClick={() => setReviewAction("DECLINE")}
                  className={`rounded-lg border p-2.5 text-center text-xs font-semibold transition-all ${
                    reviewAction === "DECLINE"
                      ? "border-red-500 bg-red-500/15 text-red-700 dark:text-red-300"
                      : "border-border bg-card text-muted-foreground hover:border-border/80"
                  }`}
                >
                  Decline
                </button>
                <button
                  type="button"
                  disabled={reviewItem.status === "IN_PROGRESS"}
                  onClick={() => setReviewAction("ESCALATE")}
                  className={`rounded-lg border p-2.5 text-center text-xs font-semibold transition-all ${
                    reviewAction === "ESCALATE"
                      ? "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      : "border-border bg-card text-muted-foreground hover:border-border/80"
                  }`}
                >
                  Escalate
                </button>
              </div>

              {reviewAction === "ACCEPT" && maintenanceCoordinator && dispatchWorkers.length > 0 && (
                <Field id="qf-review-worker" label="Assign technician">
                  <select id="qf-review-worker" value={reviewWorkerId} onChange={(event) => setReviewWorkerId(event.target.value)}
                    className="h-9 w-full rounded-md border bg-background px-3 text-sm">
                    <option value="">Select a technician</option>
                    {dispatchWorkers.map((worker) => (
                      <option key={worker.id} value={worker.id}>
                        {worker.displayName} — {worker.profession || "Profession not set"} — {AVAILABILITY_LABELS[worker.workerAvailability]}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              {reviewAction === "ACCEPT" && dispatchWorkers.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  {maintenanceCoordinator ? "No eligible technicians to select." : "Accept this request to add it to your QuickFix repairs."}
                </p>
              )}

              {(reviewAction === "DECLINE" || reviewAction === "ESCALATE") && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  {reviewAction === "DECLINE" ? "Declining" : "Escalating"} will route the ticket back to the standard maintenance queue without losing ticket progress.
                </p>
              )}

              <Field
                id="qf-review-reason"
                label={
                  reviewAction === "ACCEPT"
                    ? "Notes or Instructions (Optional)"
                    : "Reason (Mandatory)"
                }
                error={reviewError || undefined}
              >
                <Textarea
                  id="qf-review-reason"
                  value={reviewReason}
                  onChange={(e) => setReviewReason(e.target.value)}
                  placeholder={
                    reviewAction === "ACCEPT"
                      ? "e.g., Replacement cable in storage room, attending in 15 mins..."
                      : "e.g., Motherboard failure requires standard procurement..."
                  }
                  rows={3}
                  className="text-xs"
                />
              </Field>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReviewItem(null)}
                disabled={reviewLoading}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => void handleReviewSubmit()}
                disabled={reviewLoading}
                className={
                  reviewAction === "ACCEPT"
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                    : "bg-red-600 hover:bg-red-700 text-white"
                }
              >
                {reviewLoading
                  ? "Processing..."
                  : reviewAction === "ACCEPT"
                    ? maintenanceCoordinator ? "Assign Technician" : "Confirm Acceptance"
                    : reviewAction === "DECLINE"
                      ? "Confirm Decline"
                      : "Confirm Escalation"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Resolve Modal (Worker) */}
      {resolveItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-lg font-semibold text-foreground">
                Submit Resolution for QF #{resolveItem.id}
              </h3>
              <button
                type="button"
                onClick={() => setResolveItem(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-muted-foreground">
              Ticket #{resolveItem.ticketId} · Room {resolveItem.classroomCode} · {resolveItem.ticketCategory}
            </p>

            <Field
              id="qf-resolve-notes"
              label="Resolution Notes (Mandatory)"
              error={resolveError || undefined}
              hint="Explain the work performed, parts fixed/replaced, and verify operation."
            >
              <Textarea
                id="qf-resolve-notes"
                onChange={(e) => setResolveNote(e.target.value)}
                placeholder="e.g., Replaced HDMI adapter and calibrated display resolution. Projector verified functional."
                rows={4}
                className="text-xs"
              />
            </Field>

            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setResolveItem(null)}
                disabled={resolveLoading}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => void handleResolveSubmit()}
                disabled={resolveLoading}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {resolveLoading ? "Submitting..." : "Mark as Resolved"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Verify Modal (CR) */}
      {verifyItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-lg font-semibold text-foreground">
                Verify QuickFix Resolution #{verifyItem.id}
              </h3>
              <button
                type="button"
                onClick={() => setVerifyItem(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                ✕
              </button>
            </div>

            <div className="rounded-lg bg-muted/40 p-3 text-xs space-y-1">
              <p className="font-semibold text-foreground">
                Ticket #{verifyItem.ticketId} · Room {verifyItem.classroomCode}
              </p>
              <p className="text-muted-foreground">Worker Note: {verifyItem.resolutionNote}</p>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-semibold text-foreground block">
                Verification Result
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setVerifyConfirmed(true)}
                  className={`rounded-lg border p-2.5 text-center text-xs font-semibold transition-all ${
                    verifyConfirmed
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "border-border bg-card text-muted-foreground hover:border-border/80"
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4 mx-auto mb-1 text-emerald-600 dark:text-emerald-300" />
                  Confirmed Fixed
                </button>
                <button
                  type="button"
                  onClick={() => setVerifyConfirmed(false)}
                  className={`rounded-lg border p-2.5 text-center text-xs font-semibold transition-all ${
                    !verifyConfirmed
                      ? "border-red-500 bg-red-500/15 text-red-700 dark:text-red-300"
                      : "border-border bg-card text-muted-foreground hover:border-border/80"
                  }`}
                >
                  <XCircle className="h-4 w-4 mx-auto mb-1 text-red-600 dark:text-red-300" />
                  Still Broken / Needs Work
                </button>
              </div>

              {!verifyConfirmed && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  Rejecting will escalate this ticket to the standard maintenance queue with your feedback.
                </p>
              )}

              <Field
                id="qf-verify-feedback"
                label={verifyConfirmed ? "Feedback (Optional)" : "Reason / Feedback (Mandatory)"}
                error={verifyError || undefined}
              >
                <Textarea
                  id="qf-verify-feedback"
                  value={verifyNote}
                  onChange={(e) => setVerifyNote(e.target.value)}
                  placeholder={
                    verifyConfirmed
                      ? "e.g., Tested display in class, working properly. Thank you!"
                      : "e.g., Projector still turns off randomly after 5 minutes."
                  }
                  rows={3}
                  className="text-xs"
                />
              </Field>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setVerifyItem(null)}
                disabled={verifyLoading}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => void handleVerifySubmit()}
                disabled={verifyLoading}
                className={
                  verifyConfirmed
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                    : "bg-red-600 hover:bg-red-700 text-white"
                }
              >
                {verifyLoading ? "Saving..." : verifyConfirmed ? "Verify & Close" : "Submit Rejection"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
