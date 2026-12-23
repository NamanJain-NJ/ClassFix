"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { TicketPhoto } from "@/components/tickets/ticket-photo";
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  PauseCircle,
  Play,
  QrCode,
  RefreshCw,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmationDialog } from "@/components/feedback/confirmation-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { uploadTicketPhoto } from "@/lib/tickets/photo-api";
import { notify } from "@/lib/notify";
import { isTicketStatus, type TicketStatus } from "@/lib/tickets/status";
import type { TicketRecord } from "@/lib/tickets/types";
import type { WorkerDashboardData } from "@/lib/worker/types";
import { WorkerDispatchPanel } from "@/components/worker/worker-dispatch-panel";
import { WorkerOverview } from "@/components/worker/worker-overview";
import { WorkerTicketBrowser } from "@/components/worker/worker-ticket-browser";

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

type WorkerView = "overview" | "tickets" | "assigned" | "oversight";
type AssignedQueue = "active" | "quickfix" | "on_hold";

export function WorkerDashboard({ view, initialQueue = "active", initialTicketView = "available" }: {
  view: WorkerView;
  initialQueue?: AssignedQueue;
  initialTicketView?: "available" | "history";
}) {
  const [data, setData] = useState<WorkerDashboardData | null>(null);
  const [activeTab, setActiveTab] = useState<AssignedQueue>(initialQueue);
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

  const dashboardRequest = useRef<AbortController | null>(null);
  const loadDashboard = useCallback(() => {
    dashboardRequest.current?.abort();
    const controller = new AbortController();
    dashboardRequest.current = controller;
    const { signal } = controller;
    return apiFetch("/api/worker/dashboard", { signal })
      .then(async (res) => {
        if (signal?.aborted) return;
        if (!res.ok) {
          setError(res.status === 403
            ? "Access restricted. This dashboard is only available for maintenance workers."
            : "Unable to load worker dashboard. Please try again.");
          return;
        }
        const dashboardData = (await res.json()) as WorkerDashboardData;
        if (signal?.aborted) return;
        setData(dashboardData);
        setError(null);
      })
      .catch(() => {
        if (!signal?.aborted) setError("Network error loading dashboard.");
      })
      .finally(() => {
        if (dashboardRequest.current === controller) {
          dashboardRequest.current = null;
          setLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    void loadDashboard();
    function refreshVisibleQueue() {
      if (document.visibilityState !== "hidden" && !dashboardRequest.current) void loadDashboard();
    }
    const interval = window.setInterval(refreshVisibleQueue, 10_000);
    document.addEventListener("visibilitychange", refreshVisibleQueue);
    return () => {
      dashboardRequest.current?.abort();
      dashboardRequest.current = null;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshVisibleQueue);
    };
  }, [loadDashboard]);

  function refreshDashboard() {
    setLoading(true);
    void loadDashboard();
  }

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
          description: "Could not update this ticket. Refresh the queue to check its current assignment.",
          tone: "error",
        });
        return;
      }
      notify({
        title: ticket.status === "ASSIGNED" ? "Ticket accepted" : "Work resumed",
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
      await uploadTicketPhoto(String(photoTicket.id), photoFile);
      notify({
        title: "Photo Uploaded",
        description: `Proof of work image attached to Ticket #${photoTicket.id}.`,
        tone: "success",
      });
      setPhotoTicket(null);
      setPhotoFile(null);
      setPhotoPreview(null);
      await loadDashboard();
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "Could not upload the photo.");
    } finally {
      setPhotoUploading(false);
    }
  }

  if (loading && data === null) {
    return <LoadingState label="Loading maintenance task queues and dashboard..." />;
  }

  if (error && data === null) {
    return <ErrorState title="Cannot load dashboard" description={error} onRetry={refreshDashboard} />;
  }

  if (data === null) {
    return null;
  }

  const refresh = (
    <Button type="button" variant="ghost" size="sm" onClick={refreshDashboard} disabled={loading}
      className="gap-1.5 text-muted-foreground">
      <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
      Refresh
    </Button>
  );
  const refreshError = error && <p role="alert" className="text-sm text-destructive">{error}</p>;

  if (view === "overview") {
    return <WorkerOverview data={data} />;
  }

  if (view === "tickets") {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap justify-end gap-2">
          {data.maintenanceCoordinator && <ButtonLink href="/app/work/dispatch" size="sm">Maintenance dispatch</ButtonLink>}
          <ButtonLink href="/app/work" size="sm" variant="outline">Open assigned work</ButtonLink>
          {refresh}
        </div>
        {refreshError}
        <WorkerTicketBrowser data={data} initialView={initialTicketView} claimingId={claimingTicketId}
          onClaim={(ticket) => void handleClaim(ticket)} />
      </div>
    );
  }

  if (view === "oversight" && data.maintenanceCoordinator) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/app/quickfix" size="sm" variant="outline">QuickFix queue</ButtonLink>
          {(data.assignedTickets.length > 0 || data.onHoldTickets.length > 0) && (
            <ButtonLink href="/app/work" size="sm" variant="outline">My assigned repairs</ButtonLink>
          )}
        </div>
        <WorkerDispatchPanel />
      </div>
    );
  }

  const queues = {
    active: { label: "Active work", icon: Wrench, title: "Your assigned work orders", empty: "No active work orders",
      description: "Newly assigned, in-progress, and reopened repairs appear here.", tickets: data.assignedTickets },
    quickfix: { label: "QuickFix", icon: QrCode, title: "Your active QuickFix repairs", empty: "No active QuickFix repairs",
      description: "QuickFix repairs assigned to you appear here while they are active.",
      tickets: data.assignedTickets.filter((ticket) => ticket.channel === "QUICKFIX") },
    on_hold: { label: "On hold", icon: Clock, title: "Awaiting parts or escalation", empty: "No tickets on hold",
      description: "Repairs waiting for parts or escalated for support appear here.", tickets: data.onHoldTickets },
  };
  const queue = queues[activeTab];

  return (
    <div className="space-y-6">
      {view === "oversight" && (
        <div className="flex flex-wrap gap-2" aria-label="Maintenance ticket queues">
          <ButtonLink href="/app/repair-tickets" size="sm" variant="outline">Available work &amp; history</ButtonLink>
          <ButtonLink href="/app/quickfix" size="sm" variant="outline">QuickFix queue</ButtonLink>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(queues) as AssignedQueue[]).map((key) => {
            const { label, icon: Icon, tickets } = queues[key];
            return (
              <Button key={key} type="button" size="sm" variant={activeTab === key ? "default" : "outline"}
                aria-pressed={activeTab === key} onClick={() => setActiveTab(key)} className="gap-1.5">
                <Icon className="size-4" />
                {label} ({tickets.length})
              </Button>
            );
          })}
        </div>
        {refresh}
      </div>
      {refreshError}

      <section aria-labelledby="queue-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="queue-heading" className="font-heading text-lg font-semibold">{queue.title}</h2>
          <span className="text-xs text-muted-foreground">{queue.tickets.length} tickets</span>
        </div>

        {queue.tickets.length === 0 ? (
          <EmptyState title={queue.empty} description={queue.description}
            action={activeTab === "active" ? <ButtonLink href="/app/repair-tickets">Browse available tickets</ButtonLink> : undefined} />
        ) : (
          <div className="space-y-3.5">
            {queue.tickets.map((ticket) => {
              const workNote = ticket.events.findLast((event) => event.toStatus === ticket.status)?.note;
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
                            ["URGENT", "HIGH"].includes(ticket.priority)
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

                  {workNote && (activeTab === "on_hold" || ["REOPENED", "REJECTED_RESOLUTION"].includes(ticket.status)) && (
                    <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
                      <p className="font-medium">{activeTab === "on_hold" ? "Blocker" : "Reopening note"}</p>
                      <p className="whitespace-pre-line text-muted-foreground">{workNote}</p>
                    </div>
                  )}

                  {ticket.attachments && ticket.attachments.length > 0 && (
                    <div className="space-y-1">
                      <TicketPhoto key={ticket.attachments[0].id} attachment={ticket.attachments[0]} />
                      <p className="text-xs text-muted-foreground">
                        {ticket.attachments.length} {ticket.attachments.length === 1 ? "photo" : "photos"}
                      </p>
                    </div>
                  )}

                  {/* Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-border/60">
                    <div className="flex flex-wrap items-center gap-2">
                      {ticket.channel === "QUICKFIX" && (
                        <ButtonLink href="/app/quickfix" size="sm">Open QuickFix</ButtonLink>
                      )}
                      {ticket.channel !== "QUICKFIX" && activeTab !== "on_hold" && (
                        <>
                          {["ASSIGNED", "REOPENED", "REJECTED_RESOLUTION"].includes(ticket.status) && (
                            <Button
                              type="button"
                              size="sm"
                              disabled={transitioning}
                              onClick={() => void handleQuickStart(ticket)}
                              className="gap-1.5"
                            >
                              <Play className="h-3.5 w-3.5" />
                              {ticket.status === "ASSIGNED" ? "Accept & start work" : "Resume Work"}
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
                      {ticket.channel !== "QUICKFIX" && activeTab === "on_hold" && (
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

                          {ticket.status === "AWAITING_PARTS" && (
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
