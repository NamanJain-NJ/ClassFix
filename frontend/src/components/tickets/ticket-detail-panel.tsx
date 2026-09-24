"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Paperclip,
  Sparkles,
  UserCheck,
  Wrench,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmationDialog } from "@/components/feedback/confirmation-dialog";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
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

export function TicketDetailPanel({ ticketId }: { ticketId: string }) {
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
      await ensureCsrfCookie();
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiFetch(`/api/tickets/${ticketId}/attachments`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        setPhotoError(errorData?.message || "Failed to upload photo.");
        return;
      }
      notify({
        title: "Photo Uploaded",
        description: "Attachment added successfully.",
        tone: "success",
      });
      const refreshedRes = await apiFetch(`/api/tickets/${encodeURIComponent(ticketId)}`);
      if (refreshedRes.ok) {
        setTicket((await refreshedRes.json()) as TicketRecord);
      }
    } catch {
      setPhotoError("Network error while uploading photo.");
    } finally {
      setPhotoUploading(false);
    }
  }

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      try {
        const res = await apiFetch(`/api/tickets/${encodeURIComponent(ticketId)}`);
        if (res.status === 403) {
          if (isMounted) setError("You do not have permission to view this ticket.");
          return;
        }
        if (res.status === 404) {
          if (isMounted) setError("This ticket was not found.");
          return;
        }
        if (!res.ok) {
          if (isMounted) setError("Failed to load ticket details.");
          return;
        }
        const data = (await res.json()) as TicketRecord;
        if (isMounted) setTicket(data);

        // Fetch allowed transitions
        const transRes = await apiFetch(`/api/tickets/${encodeURIComponent(ticketId)}/allowed-transitions`);
        if (transRes.ok && isMounted) {
          const transData = (await transRes.json()) as AllowedTransition[];
          setTransitions(transData);
        }

        // Fetch QuickFix details if applicable
        try {
          const qfRes = await apiFetch(`/api/quickfix/tickets/${encodeURIComponent(ticketId)}`);
          if (qfRes.ok && isMounted) {
            setQuickFix((await qfRes.json()) as QuickFixRequestRecord);
          } else if (isMounted) {
            setQuickFix(null);
          }
        } catch {
          if (isMounted) setQuickFix(null);
        }
      } catch {
        if (isMounted) setError("Network error loading ticket.");
      }
    }

    void loadData();

    return () => {
      isMounted = false;
    };
  }, [ticketId]);

  async function executeAction() {
    if (!ticket || !selectedTransition) {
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
          note: actionNote.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        setActionError(
          errorData?.message ||
            `Could not update ticket to ${selectedTransition.label}. Please try again.`,
        );
        return;
      }

      const updated = (await res.json()) as TicketRecord;
      setTicket(updated);
      setSelectedTransition(null);
      setActionNote("");

      notify({
        title: "Ticket status updated",
        description: `Status changed to ${selectedTransition.label}.`,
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
    return <ErrorState title="Cannot open ticket" description={error} onRetry={() => window.location.reload()} />;
  }
  if (ticket === null) {
    return <LoadingState label="Loading ticket details..." />;
  }

  return (
    <div className="space-y-6">
      {/* Ticket Header & Location Context Card */}
      <div className="rounded-lg border border-border/80 bg-card p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                Ticket #{ticket.id}
              </span>
              <span className="text-muted-foreground">·</span>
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

          {ticket.assignedWorkerName && (
            <div className="flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-primary">
              <Wrench className="h-3 w-3" />
              <span className="font-medium">Assigned to: {ticket.assignedWorkerName}</span>
            </div>
          )}
        </div>

        {/* Issue Description */}
        <div className="pt-2 border-t border-border/60">
          <h4 className="text-xs font-semibold uppercase text-muted-foreground mb-1">Description</h4>
          <p className="text-sm text-foreground whitespace-pre-line">{ticket.description}</p>
        </div>

        {/* Attachments Section */}
        <div className="pt-2 border-t border-border/60 space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase text-muted-foreground flex items-center gap-1">
              <Paperclip className="h-3 w-3" />
              Attachments ({ticket.attachments ? ticket.attachments.length : 0})
            </h4>
            <label className="cursor-pointer inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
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
          </div>

          {photoError && (
            <p className="text-xs text-destructive">{photoError}</p>
          )}

          {ticket.attachments && ticket.attachments.length > 0 ? (
            <div className="flex flex-wrap gap-3">
              {ticket.attachments.map((att) => (
                <div key={att.id} className="relative rounded-lg border border-border overflow-hidden bg-muted/30">
                  {att.contentType.startsWith("image/") ? (
                    <Image
                      src={att.url}
                      alt={att.originalFilename}
                      width={120}
                      height={90}
                      unoptimized
                      className="h-20 w-28 object-cover"
                    />
                  ) : (
                    <div className="h-20 w-28 flex items-center justify-center text-xs text-muted-foreground p-2 text-center">
                      {att.originalFilename}
                    </div>
                  )}
                  <p className="text-[10px] text-muted-foreground p-1 truncate max-w-[112px]">
                    {att.originalFilename}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
        </div>


        <div className="flex items-center justify-between text-caption text-muted-foreground pt-1 text-xs">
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
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-5 shadow-xs space-y-3">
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
          {quickFix.status === "RESOLVED" && ticket.status === "VERIFICATION_PENDING" && (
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
      {ticket.channel === "STANDARD" && !quickFix && !["VERIFIED", "CLOSED", "CANCELLED"].includes(ticket.status) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-primary/30 bg-primary/5 p-4 text-xs shadow-xs">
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
      {transitions.length > 0 && (
        <div className="rounded-lg border border-border/80 bg-card p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-primary" />
              Available Workflow Actions
            </h3>
            <span className="text-xs text-muted-foreground">Role-authorized status transitions</span>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {transitions.map((trans) => {
              let variant: "default" | "outline" | "destructive" = "outline";
              if (trans.tone === "primary") variant = "default";
              if (trans.tone === "destructive") variant = "destructive";

              return (
                <Button
                  key={trans.targetStatus}
                  type="button"
                  variant={variant}
                  size="sm"
                  onClick={() => {
                    setSelectedTransition(trans);
                    setActionNote("");
                    setActionError(null);
                  }}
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
      <section className="space-y-3" aria-labelledby="history-heading">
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
                <span className="absolute -left-[23px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-background" />
                <div className="rounded-lg border border-border/70 bg-card p-3 shadow-xs space-y-1">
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
            selectedTransition.notePrompt ||
            `Are you sure you want to transition this ticket to ${selectedTransition.label}?`
          }
          confirmLabel={selectedTransition.label}
          tone={selectedTransition.tone === "destructive" ? "destructive" : "default"}
          isConfirming={saving}
          onConfirm={() => void executeAction()}
        >
          {selectedTransition.requiresNote && (
            <div className="mt-3 space-y-2">
              <Field
                id="transition-note"
                label="Action Note"
                hint={selectedTransition.notePrompt || "Mandatory justification"}
              >
                <Textarea
                  id="transition-note"
                  required
                  maxLength={4000}
                  rows={3}
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder={selectedTransition.notePrompt || "Enter note here..."}
                  className="text-sm"
                />
              </Field>

              {actionError && (
                <div className="flex items-center gap-2 text-xs text-destructive">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}
            </div>
          )}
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
