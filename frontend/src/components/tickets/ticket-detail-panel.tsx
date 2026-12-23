"use client";

import { useCallback, useEffect, useState } from "react";
import { WorkerPicker } from "@/components/admin/worker-picker";
import type { UserDetailRecord } from "@/lib/admin/types";
import { AVAILABILITY_LABELS } from "@/lib/worker/professions";
import { TicketAssignmentHistory } from "@/components/tickets/ticket-assignment-history";
import { TicketPhoto } from "@/components/tickets/ticket-photo";
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Paperclip,
  Sparkles,
  UserCheck,
  HardHat,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";

import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmationDialog } from "@/components/feedback/confirmation-dialog";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { useLiveRefresh } from "@/lib/hooks/use-live-refresh";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { uploadTicketPhoto } from "@/lib/tickets/photo-api";
import { notify } from "@/lib/notify";
import { isTicketStatus, type TicketStatus } from "@/lib/tickets/status";
import type { AllowedTransition, TicketRecord } from "@/lib/tickets/types";
import {
  type QuickFixRequestRecord,
  type VerifyQuickFixPayload,
  QUICKFIX_STATUS_CONFIG,
} from "@/lib/quickfix/types";

function formatWhen(value: string | null): string {
  if (!value) {
    return "";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString();
}

function roleLabel(role?: string | null): string {
  if (!role) return "";
  switch (role) {
    case "CR":
      return "Class Representative";
    case "MAINTENANCE_WORKER":
      return "Maintenance Staff";
    case "ADMIN":
      return "Administrator";
    default:
      return role;
  }
}

export function TicketDetailPanel({ ticketId, isAdmin = false, isWorker = false, currentUserId }: {
  ticketId: string;
  isAdmin?: boolean;
  isWorker?: boolean;
  currentUserId?: string;
}) {
  const [selectedWorkerId, setSelectedWorkerId] = useState("");
  const [workerProfile, setWorkerProfile] = useState<UserDetailRecord | null>(null);
  const [ticket, setTicket] = useState<TicketRecord | null>(null);
  const [transitions, setTransitions] = useState<AllowedTransition[]>([]);
  const [selectedTransition, setSelectedTransition] = useState<AllowedTransition | null>(null);
  const [actionNote, setActionNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // QuickFix integration states
  const [quickFix, setQuickFix] = useState<QuickFixRequestRecord | null>(null);
  const [requestingQuickFix, setRequestingQuickFix] = useState(false);
  const [qfVerifyOpen, setQfVerifyOpen] = useState(false);
  const [qfVerifyConfirmed, setQfVerifyConfirmed] = useState(true);
  const [qfVerifyNote, setQfVerifyNote] = useState("");
  const [qfVerifyLoading, setQfVerifyLoading] = useState(false);
  const [qfVerifyError, setQfVerifyError] = useState<string | null>(null);
  const [qfHistoryExpanded, setQfHistoryExpanded] = useState(false);

  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  async function handleUploadAttachment(file: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Only image files (JPEG, PNG, WEBP) are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Image size must be 5 MB or less.");
      return;
    }

    setPhotoUploading(true);
    setPhotoError(null);
    try {
      await uploadTicketPhoto(ticketId, file);
      notify({
        title: "Photo Uploaded",
        description: "Attachment added successfully.",
        tone: "success",
      });
      const refreshedRes = await apiFetch(`/api/tickets/${encodeURIComponent(ticketId)}`);
      if (refreshedRes.ok) {
        setTicket((await refreshedRes.json()) as TicketRecord);
      }
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "Could not upload the photo.");
    } finally {
      setPhotoUploading(false);
    }
  }

  const loadTicket = useCallback(async (signal?: AbortSignal) => {
    const id = encodeURIComponent(ticketId);
    try {
      const res = await apiFetch(`/api/tickets/${id}`, { signal });
      if (signal?.aborted) return;
      if (res.status === 401 || res.status === 403 || res.status === 404) {
        setTicket(null);
        setTransitions([]);
        setQuickFix(null);
        setError(res.status === 404 ? "This ticket was not found." : "You do not have permission to view this ticket.");
        return;
      }
      if (!res.ok) throw new Error("Ticket lookup failed");
      const data = (await res.json()) as TicketRecord;
      if (signal?.aborted) return;
      setTicket(data);
      setError(null);

      const transRes = await apiFetch(`/api/tickets/${id}/allowed-transitions`, { signal });
      if (transRes.ok) {
        const actions = (await transRes.json()) as AllowedTransition[];
        if (!signal?.aborted) setTransitions(actions);
      } else if (!signal?.aborted) {
        setTransitions([]);
      }

      const qfRes = await apiFetch(`/api/quickfix/tickets/${id}`, { signal });
      if (qfRes.ok) {
        const request = (await qfRes.json()) as QuickFixRequestRecord;
        if (!signal?.aborted) setQuickFix(request);
      } else if (qfRes.status === 404 && !signal?.aborted) {
        setQuickFix(null);
      }
    } catch {
      if (!signal?.aborted) setError("Could not refresh ticket details.");
    }
  }, [ticketId]);

  useEffect(() => {
    const controller = new AbortController();
    void loadTicket(controller.signal);
    return () => controller.abort();
  }, [loadTicket]);

  useLiveRefresh(loadTicket, {
    paused: Boolean(selectedTransition) || saving || photoUploading || requestingQuickFix || qfVerifyOpen,
    scope: ticketId,
    intervalMs: 10_000,
  });

  const assignedWorkerId = ticket?.assignedWorker?.id ?? ticket?.assignedWorkerId;
  useEffect(() => {
    if (!isAdmin || !assignedWorkerId) return;
    const controller = new AbortController();
    void apiFetch(`/api/admin/users/${encodeURIComponent(assignedWorkerId)}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return;
        const profile = (await res.json()) as UserDetailRecord;
        if (!controller.signal.aborted) setWorkerProfile(profile);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [isAdmin, assignedWorkerId]);

  const assignedProfile = isAdmin && workerProfile?.id === assignedWorkerId ? workerProfile : null;

  function openAction(transition: AllowedTransition) {
    setSelectedWorkerId("");
    setSelectedTransition(transition);
    setActionNote("");
    setActionError(null);
  }

  async function executeAction() {
    if (!ticket || !selectedTransition) {
      return;
    }
    if (selectedTransition.targetStatus === "ASSIGNED" && !selectedWorkerId) {
      setActionError("Select an eligible maintenance worker.");
      return;
    }
    if (selectedTransition.requiresNote && actionNote.trim().length === 0) {
      setActionError("A note explaining this change is required.");
      return;
    }

    setSaving(true);
    setActionError(null);
    try {
      await ensureCsrfCookie();
      const res = await apiFetch(`/api/tickets/${ticket.id}/transitions`, {
        method: "POST",
        body: JSON.stringify({
          targetStatus: selectedTransition.targetStatus,
          workerId: selectedTransition.targetStatus === "ASSIGNED" ? selectedWorkerId : undefined,
          note: actionNote.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        const ineligible = errorData?.error === "worker_unavailable" || errorData?.error === "invalid_worker";
        setActionError(ineligible
          ? "This worker is no longer eligible. Reopen the picker to refresh the list."
          : errorData?.message || `Could not update ticket to ${selectedTransition.label}. Please try again.`);
        return;
      }

      const updated = (await res.json()) as TicketRecord;
      setTicket(updated);
      setSelectedTransition(null);
      setActionNote("");

      const accepted = isWorker && ticket.status === "ASSIGNED" && updated.status === "IN_PROGRESS";
      notify({
        title: accepted ? "Ticket accepted" : "Ticket status updated",
        description: accepted ? "The repair is now in progress." : `Status changed to ${updated.status.replaceAll("_", " ").toLowerCase()}.`,
        tone: "success",
      });

      // Refresh allowed transitions
      const transRes = await apiFetch(`/api/tickets/${encodeURIComponent(ticket.id)}/allowed-transitions`);
      if (transRes.ok) {
        setTransitions((await transRes.json()) as AllowedTransition[]);
      }
    } catch {
      setActionError("An error occurred while updating the ticket.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRequestQuickFix() {
    if (!ticket) return;
    try {
      setRequestingQuickFix(true);
      await ensureCsrfCookie();
      const res = await apiFetch(`/api/quickfix/tickets/${encodeURIComponent(ticket.id)}/request`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        notify({
          title: "Could not request QuickFix",
          description: err?.message || "Ticket is not eligible for QuickFix.",
          tone: "error",
        });
        return;
      }
      const newQf = (await res.json()) as QuickFixRequestRecord;
      setQuickFix(newQf);
      notify({
        title: "QuickFix Requested",
        description: "Ticket successfully escalated to QuickFix rapid response.",
        tone: "success",
      });
      const refreshedRes = await apiFetch(`/api/tickets/${encodeURIComponent(ticket.id)}`);
      if (refreshedRes.ok) {
        setTicket((await refreshedRes.json()) as TicketRecord);
      }
    } catch {
      notify({
        title: "Error",
        description: "Network error requesting QuickFix.",
        tone: "error",
      });
    } finally {
      setRequestingQuickFix(false);
    }
  }

  async function handleQuickFixVerify() {
    if (!quickFix || !ticket) return;
    if (!qfVerifyConfirmed && !qfVerifyNote.trim()) {
      setQfVerifyError("A reason is required when rejecting a resolution.");
      return;
    }
    try {
      setQfVerifyLoading(true);
      setQfVerifyError(null);
      await ensureCsrfCookie();
      const payload: VerifyQuickFixPayload = {
        confirmed: qfVerifyConfirmed,
        note: qfVerifyNote.trim() || undefined,
      };
      const res = await apiFetch(`/api/quickfix/requests/${quickFix.id}/verify`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setQfVerifyError(err?.message || "Failed to verify QuickFix resolution.");
        return;
      }
      notify({
        title: qfVerifyConfirmed ? "Resolution Verified" : "Ticket Escalated",
        description: qfVerifyConfirmed
          ? "QuickFix resolution confirmed and ticket completed."
          : "Issue returned to regular maintenance queue.",
        tone: qfVerifyConfirmed ? "success" : "info",
      });
      setQfVerifyOpen(false);
      setQfVerifyNote("");
      const refreshedTicket = await apiFetch(`/api/tickets/${encodeURIComponent(ticket.id)}`);
      if (refreshedTicket.ok) {
        setTicket((await refreshedTicket.json()) as TicketRecord);
      }
      const refreshedQf = await apiFetch(`/api/quickfix/tickets/${encodeURIComponent(ticket.id)}`);
      if (refreshedQf.ok) {
        setQuickFix((await refreshedQf.json()) as QuickFixRequestRecord);
      }
    } catch {
      setQfVerifyError("Network error while submitting verification.");
    } finally {
      setQfVerifyLoading(false);
    }
  }

  if (error && ticket === null) {
    return <ErrorState title="Cannot open ticket" description={error} onRetry={() => void loadTicket()} />;
  }
  if (ticket === null) {
    return <LoadingState label="Loading ticket details..." />;
  }

  const assignmentAction = isWorker
    ? transitions.find((transition) => transition.targetStatus === "ASSIGNED")
    : undefined;
  const acceptanceAction = isWorker && ticket.status === "ASSIGNED" && (!quickFix || ticket.channel !== "QUICKFIX")
    ? transitions.find((transition) => transition.targetStatus === "IN_PROGRESS")
    : undefined;
  const canAddPhoto = !isAdmin
    && (!isWorker || (currentUserId !== undefined && ticket.assignedWorkerId === currentUserId));
  const otherActions = ((isAdmin && !isWorker) || (ticket.channel === "QUICKFIX" && quickFix) ? [] : transitions).filter((transition) =>
    transition !== assignmentAction && transition !== acceptanceAction,
  );

  return (
    <div className="space-y-6">
      {error && <p role="status" className="text-sm text-destructive">{error}</p>}
      {/* Ticket Header & Location Context Card */}
      <div className="space-y-5 rounded-xl border bg-card p-4 shadow-xs sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-xs font-semibold break-all text-primary">
                Ticket #{ticket.id}
              </span>
              <p className="text-sm font-medium text-muted-foreground">
                Classroom {ticket.classroomCode} · {ticket.classroomLabel}
              </p>
            </div>
            <h2 className="mt-1 font-heading text-xl font-semibold text-foreground">
              {ticket.category}
            </h2>
          </div>
          {isTicketStatus(ticket.status) ? (
            <StatusBadge status={ticket.status as TicketStatus} />
          ) : (
            <span className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium">{ticket.status}</span>
          )}
        </div>

        {/* Academic Location Bar */}
        {(ticket.departmentName || ticket.programName || ticket.sectionName) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-muted/40 p-2.5 text-xs text-muted-foreground border border-border/50">
            {ticket.departmentName && (
              <span><strong>Department:</strong> {ticket.departmentName}</span>
            )}
            {ticket.programName && (
              <span><strong>Program:</strong> {ticket.programName}{ticket.yearLabel ? ` (${ticket.yearLabel})` : ""}</span>
            )}
            {ticket.sectionName && (
              <span><strong>Section:</strong> {ticket.sectionName}</span>
            )}
          </div>
        )}

        {/* Affected Asset & Assignee Information */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          {ticket.assetIdentifier && (
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-muted-foreground">Affected Asset:</span>
              <span className="rounded bg-accent/60 px-2 py-0.5 font-mono font-medium text-accent-foreground">
                {ticket.assetIdentifier}
              </span>
              {ticket.assetType && (
                <span className="text-muted-foreground">({ticket.assetType})</span>
              )}
            </div>
          )}

        </div>

        <section aria-labelledby="assigned-worker-heading" className="space-y-2 rounded-lg border bg-muted/30 p-4">
          <h3 id="assigned-worker-heading" className="flex items-center gap-2 text-sm font-semibold">
            <HardHat className="size-4 text-primary" />
            Assigned Maintenance Worker
          </h3>
          {ticket.assignedWorker || ticket.assignedWorkerName ? (
            <>
              <p className="font-medium">{ticket.assignedWorker?.name ?? ticket.assignedWorkerName}</p>
              <p className="text-sm text-muted-foreground">{ticket.assignedWorker?.profession || "Profession not set"}</p>
              <dl className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {ticket.assignedWorker?.assignedAt && (
                  <div><dt className="text-muted-foreground">Assigned on</dt><dd>{formatWhen(ticket.assignedWorker.assignedAt)}</dd></div>
                )}
                <div><dt className="text-muted-foreground">Ticket status</dt><dd>{ticket.status.replaceAll("_", " ")}</dd></div>
                {assignedProfile?.employeeId && (
                  <div><dt className="text-muted-foreground">Employee ID</dt><dd>{assignedProfile.employeeId}</dd></div>
                )}
                {assignedProfile?.workerAvailability && (
                  <div><dt className="text-muted-foreground">Availability</dt><dd>{AVAILABILITY_LABELS[assignedProfile.status === "ACTIVE" ? assignedProfile.workerAvailability : "UNAVAILABLE"]}</dd></div>
                )}
                {assignedProfile?.maintenanceUnit && (
                  <div><dt className="text-muted-foreground">Maintenance unit</dt><dd>{assignedProfile.maintenanceUnit}</dd></div>
                )}
                {assignedProfile?.email && (
                  <div><dt className="text-muted-foreground">Email</dt><dd className="break-all">{assignedProfile.email}</dd></div>
                )}
                {assignedProfile?.contactNumber && (
                  <div><dt className="text-muted-foreground">Phone</dt><dd>{assignedProfile.contactNumber}</dd></div>
                )}
              </dl>
              {isAdmin && assignedProfile?.role === "MAINTENANCE_WORKER" && (
                <ButtonLink href={`/app/workers?worker=${encodeURIComponent(assignedProfile.id)}`} size="sm" variant="outline">
                  View worker profile
                </ButtonLink>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{assignmentAction ? "Ready for assignment" : "Worker assignment pending"}</p>
          )}
          {ticket.status === "ASSIGNED" && (
            <p className="text-sm text-muted-foreground">Awaiting worker acceptance</p>
          )}
          {assignmentAction && (
            <Button type="button" size="sm" onClick={() => openAction(assignmentAction)}>
              {assignmentAction.label}
            </Button>
          )}
          {acceptanceAction && (
            <Button type="button" size="sm" onClick={() => openAction({
              ...acceptanceAction,
              label: "Accept & start work",
            })}>
              Accept &amp; start work
            </Button>
          )}
        </section>

        {isWorker && ticket.channel === "QUICKFIX" && quickFix && (
          <ButtonLink href="/app/quickfix" variant="outline" size="sm">Open QuickFix repairs</ButtonLink>
        )}

        {/* Issue Description */}
        <div className="pt-2 border-t border-border/60">
          <h4 className="text-xs font-semibold uppercase text-muted-foreground mb-1">Description</h4>
          <p className="text-base leading-relaxed wrap-break-word whitespace-pre-line text-foreground">{ticket.description}</p>
        </div>

        {/* Attachments Section */}
        <div className="pt-2 border-t border-border/60 space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase text-muted-foreground flex items-center gap-1">
              <Paperclip className="h-3 w-3" />
              Attachments ({ticket.attachments ? ticket.attachments.length : 0})
            </h4>
            {canAddPhoto && (
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-2 text-sm font-medium text-primary hover:bg-accent has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
              <Camera className="h-3.5 w-3.5" />
              <span>{photoUploading ? "Uploading..." : "Add Photo"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={photoUploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUploadAttachment(file);
                  e.target.value = "";
                }}
                className="sr-only"
              />
            </label>
            )}
          </div>

          {photoError && (
            <p className="text-xs text-destructive">{photoError}</p>
          )}

          {ticket.attachments && ticket.attachments.length > 0 ? (
            <div className="flex flex-wrap gap-3">
              {ticket.attachments.map((attachment) => (
                <TicketPhoto key={attachment.id} attachment={attachment} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No photos attached.</p>
          )}
        </div>


        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-caption text-muted-foreground">
          <span>
            Channel: {ticket.channel === "QUICKFIX" ? "QuickFix (Fast Track)" : "Standard Report"}
          </span>
          <span>
            Priority: {ticket.priority} · Created {formatWhen(ticket.createdAt)}
          </span>
        </div>
      </div>

      {/* QuickFix Workflow Status Card */}
      {quickFix && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-5 shadow-sm space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="font-heading text-sm font-semibold text-foreground">
                QuickFix Rapid Response #{quickFix.id}
              </span>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider ${
                QUICKFIX_STATUS_CONFIG[quickFix.status]?.tone === "warning"
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  : QUICKFIX_STATUS_CONFIG[quickFix.status]?.tone === "info"
                    ? "bg-blue-500/15 text-blue-700 dark:text-blue-400"
                    : QUICKFIX_STATUS_CONFIG[quickFix.status]?.tone === "success"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-red-500/15 text-red-700 dark:text-red-400"
              }`}
            >
              {QUICKFIX_STATUS_CONFIG[quickFix.status]?.label || quickFix.status}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-muted-foreground">
            <div>
              <span>Requested by: </span>
              <strong className="text-foreground">{quickFix.requestedByName}</strong> on {formatWhen(quickFix.requestedAt)}
            </div>
            {quickFix.assignedWorkerName && (
              <div>
                <span>Assigned Worker: </span>
                <strong className="text-primary">{quickFix.assignedWorkerName}</strong>
              </div>
            )}
            {quickFix.reviewedByName && (
              <div>
                <span>Reviewed by: </span>
                <strong className="text-foreground">{quickFix.reviewedByName}</strong>
              </div>
            )}
          </div>

          {(quickFix.status === "DECLINED" || quickFix.status === "ESCALATED") && quickFix.reviewReason && (
            <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-2.5 text-xs text-red-700 dark:text-red-300">
              <strong>{quickFix.status === "DECLINED" ? "Decline Reason: " : "Escalation Reason: "}</strong>
              {quickFix.reviewReason}
              <p className="mt-0.5 text-[11px] opacity-80">This ticket has returned to standard maintenance.</p>
            </div>
          )}

          {quickFix.resolutionNote && (
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-2.5 text-xs text-emerald-800 dark:text-emerald-300">
              <strong>Resolution Notes: </strong>
              {quickFix.resolutionNote}
            </div>
          )}

          {/* QuickFix CR Verification Controls */}
          {!isAdmin && !isWorker && quickFix.status === "RESOLVED" && ticket.status === "VERIFICATION_PENDING" && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
              <span className="text-xs font-medium text-foreground">
                The worker has submitted resolution. Please verify:
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setQfVerifyConfirmed(false);
                    setQfVerifyNote("");
                    setQfVerifyError(null);
                    setQfVerifyOpen(true);
                  }}
                  className="h-8 gap-1 text-xs border-red-500/30 text-red-600 hover:bg-red-500/10 dark:text-red-400"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Still Broken
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setQfVerifyConfirmed(true);
                    setQfVerifyNote("");
                    setQfVerifyError(null);
                    setQfVerifyOpen(true);
                  }}
                  className="h-8 gap-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Confirm Fixed
                </Button>
              </div>
            </div>
          )}

          {quickFix.events.length > 0 && (
            <div className="border-t border-border/60 pt-2">
              <button
                type="button"
                onClick={() => setQfHistoryExpanded(!qfHistoryExpanded)}
                className="text-xs font-medium text-primary hover:underline"
              >
                {qfHistoryExpanded ? "Hide QuickFix Audit History" : `Show QuickFix Audit History (${quickFix.events.length})`}
              </button>
              {qfHistoryExpanded && (
                <div className="mt-2 space-y-2">
                  {quickFix.events.map((ev) => (
                    <div key={ev.id} className="rounded border border-border/60 bg-card p-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">
                          {ev.fromStatus ? `${ev.fromStatus} → ` : ""}{ev.toStatus}
                        </span>
                        <span className="text-[10px] text-muted-foreground">{formatWhen(ev.createdAt)}</span>
                      </div>
                      <p className="text-muted-foreground text-[11px]">By {ev.actorName} ({ev.actorRole})</p>
                      {ev.note && <p className="italic text-foreground mt-0.5 text-[11px]">&quot;{ev.note}&quot;</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Upgrade to QuickFix banner for eligible Standard tickets */}
      {!isAdmin && !isWorker && ticket.channel === "STANDARD" && !quickFix && !["RESOLVED", "VERIFICATION_PENDING", "VERIFIED", "CLOSED", "CANCELLED"].includes(ticket.status) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-dashed border-primary/40 bg-primary/5 p-4 text-xs">
          <div className="space-y-0.5">
            <span className="font-semibold text-primary flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Eligible for QuickFix Rapid Intervention
            </span>
            <p className="text-muted-foreground">
              Small equipment issues can be fast-tracked to maintenance staff for prompt resolution.
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => void handleRequestQuickFix()}
            disabled={requestingQuickFix}
            className="gap-1.5 shrink-0 text-xs h-8"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {requestingQuickFix ? "Upgrading..." : "Request QuickFix"}
          </Button>
        </div>
      )}

      {/* Dynamic Lifecycle Workflow Actions Bar */}
      {otherActions.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-primary" />
              {isAdmin ? "Administrative actions" : "Available Workflow Actions"}
            </h3>
            <span className="text-xs text-muted-foreground">Role-authorized status transitions</span>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {otherActions.map((trans) => {
              let variant: "default" | "outline" | "destructive" = "outline";
              if (trans.tone === "primary") variant = "default";
              if (trans.tone === "destructive") variant = "destructive";

              return (
                <Button
                  key={trans.targetStatus}
                  type="button"
                  variant={variant}
                  size="sm"
                  onClick={() => openAction(trans)}
                  className="gap-1.5"
                >
                  {trans.tone === "primary" && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {trans.label}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {/* Ticket History Timeline */}
      {isAdmin && <TicketAssignmentHistory key={ticket.id} ticketId={ticket.id} refreshKey={ticket.events.at(-1)?.id ?? ticket.updatedAt} />}

      <section className="space-y-4 rounded-xl border bg-card p-4 shadow-xs sm:p-6" aria-labelledby="history-heading">
        <div className="flex items-center justify-between">
          <h3 id="history-heading" className="font-heading font-semibold text-foreground">
            Status History & Audit Trail
          </h3>
          <span className="text-xs text-muted-foreground">{ticket.events.length} updates</span>
        </div>

        {ticket.events.length === 0 ? (
          <p className="text-sm text-muted-foreground">No updates have been recorded yet.</p>
        ) : (
          <ol className="relative border-l border-border/80 ml-3 space-y-4 pl-4 pt-1">
            {ticket.events.map((event) => (
              <li key={event.id} className="relative">
                <span className="absolute -left-[23px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-card" />
                <div className="space-y-1 rounded-lg bg-muted/50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs">
                      {event.fromStatus ? (
                        <>
                          <span className="font-medium text-muted-foreground">{event.fromStatus}</span>
                          <ArrowRight className="h-3 w-3 text-muted-foreground/60" />
                        </>
                      ) : null}
                      <span className="font-semibold text-foreground">{event.toStatus}</span>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {formatWhen(event.createdAt)}
                    </span>
                  </div>

                  {event.note && (
                    <p className="text-xs text-foreground/90 whitespace-pre-line pt-0.5">
                      {event.note}
                    </p>
                  )}

                  <div className="flex items-center gap-2 pt-1 text-[11px] text-muted-foreground">
                    <span>by <strong>{event.actorName}</strong></span>
                    {event.actorRole && (
                      <span className="rounded bg-muted px-1.5 py-0.2 text-[10px] font-medium uppercase text-muted-foreground">
                        {roleLabel(event.actorRole)}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Transition Action Dialog */}
      {selectedTransition && (
        <ConfirmationDialog
          open={Boolean(selectedTransition)}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedTransition(null);
              setActionNote("");
              setActionError(null);
            }
          }}
          title={selectedTransition.label}
          description={
            acceptanceAction && selectedTransition.targetStatus === acceptanceAction.targetStatus
              ? "Accept this assignment and move the ticket to In progress."
              : selectedTransition.notePrompt || `Continue with ${selectedTransition.label.toLowerCase()}?`
          }
          confirmLabel={selectedTransition.label}
          tone={selectedTransition.tone === "destructive" ? "destructive" : "default"}
          isConfirming={saving}
          onConfirm={() => void executeAction()}
        >
          {selectedTransition.targetStatus === "ASSIGNED" && (
            <WorkerPicker ticket={ticket} value={selectedWorkerId} onChange={setSelectedWorkerId} coordinator={isWorker} />
          )}
          {(selectedTransition.requiresNote || selectedTransition.targetStatus === "ASSIGNED") && (
            <div className="mt-3 space-y-2">
              <Field
                id="transition-note"
                label="Action Note"
                hint={selectedTransition.notePrompt || (selectedTransition.requiresNote ? "Mandatory justification" : "Optional dispatch instructions")}
              >
                <Textarea
                  id="transition-note"
                  required={selectedTransition.requiresNote}
                  maxLength={4000}
                  rows={3}
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder={selectedTransition.notePrompt || "Enter note here..."}
                  className="text-sm"
                />
              </Field>

            </div>
          )}
          {actionError && <p role="alert" className="text-xs text-destructive">{actionError}</p>}
        </ConfirmationDialog>
      )}

      {/* QuickFix Resolution Verification Dialog */}
      {quickFix && (
        <ConfirmationDialog
          open={qfVerifyOpen}
          onOpenChange={(open) => {
            if (!open) {
              setQfVerifyOpen(false);
              setQfVerifyNote("");
              setQfVerifyError(null);
            }
          }}
          title={qfVerifyConfirmed ? "Confirm QuickFix Resolution" : "Reject QuickFix Resolution"}
          description={
            qfVerifyConfirmed
              ? "Confirm that this classroom equipment issue has been satisfactorily repaired and verified in class."
              : "Explain why this issue is still unresolved. This will escalate the ticket to standard maintenance."
          }
          confirmLabel={qfVerifyConfirmed ? "Verify & Complete" : "Submit Rejection"}
          tone={qfVerifyConfirmed ? "default" : "destructive"}
          isConfirming={qfVerifyLoading}
          onConfirm={() => void handleQuickFixVerify()}
        >
          <div className="mt-3 space-y-2">
            <Field
              id="qf-verify-note"
              label={qfVerifyConfirmed ? "Verification Feedback (Optional)" : "Reason for Rejection (Mandatory)"}
              error={qfVerifyError || undefined}
            >
              <Textarea
                id="qf-verify-note"
                rows={3}
                value={qfVerifyNote}
                onChange={(e) => setQfVerifyNote(e.target.value)}
                placeholder={
                  qfVerifyConfirmed
                    ? "e.g., Equipment tested and fully functional."
                    : "e.g., Still no display output when plugging into laptop."
                }
                className="text-sm"
              />
            </Field>
          </div>
        </ConfirmationDialog>
      )}
    </div>
  );
}
