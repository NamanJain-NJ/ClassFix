"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { StatusBadge } from "@/components/ui/status-badge";
import { useLiveRefresh } from "@/lib/hooks/use-live-refresh";
import { apiFetch } from "@/lib/api";
import { isTicketStatus } from "@/lib/tickets/status";
import type { TicketRecord } from "@/lib/tickets/types";

const INCOMING_STATUSES = new Set(["SUBMITTED", "OPEN", "UNDER_REVIEW", "APPROVED", "REOPENED", "REJECTED_RESOLUTION", "ESCALATED"]);

type DispatchView = "incoming" | "review" | "dispatched";

export function WorkerDispatchPanel({ initialView = "incoming" }: { initialView?: DispatchView }) {
  const [tickets, setTickets] = useState<TicketRecord[] | null>(null);
  const [view, setView] = useState<DispatchView>(initialView);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    (signal?: AbortSignal) =>
      apiFetch("/api/worker/dispatch/tickets", { signal })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(
              response.status === 403
                ? "Dispatch is available to designated maintenance coordinators."
                : "Could not load tickets.",
            );
          }
          const records = (await response.json()) as TicketRecord[];
          if (!signal?.aborted) {
            setTickets(records);
            setError(null);
          }
        })
        .catch((failure: unknown) => {
          if (!signal?.aborted)
            setError(
              failure instanceof Error ? failure.message : "Could not load tickets.",
            );
        }),
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useLiveRefresh(load, { intervalMs: 10_000 });

  if (error && !tickets)
    return <ErrorState title="Dispatch unavailable" description={error} />;
  if (!tickets) return <LoadingState label="Loading dispatch queue…" />;

  const incoming = tickets.filter(
    (ticket) => INCOMING_STATUSES.has(ticket.status) && !ticket.assignedWorkerId,
  );
  const readyForReview = tickets.filter((ticket) => ticket.status === "RESOLVED");
  const dispatched = tickets.filter((ticket) => !incoming.includes(ticket) && !readyForReview.includes(ticket));
  const views = {
    incoming: { label: "Incoming", tickets: incoming, action: "Review and assign", empty: "No tickets awaiting dispatch" },
    review: { label: "Repair review", tickets: readyForReview, action: "Check repair", empty: "No repairs awaiting review" },
    dispatched: { label: "Dispatched", tickets: dispatched, action: "Track repair", empty: "No dispatched tickets yet" },
  };
  const { tickets: visible, action, empty } = views[view];


  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(views) as Array<keyof typeof views>).map((key) => (
          <Button key={key} type="button" size="sm" aria-pressed={view === key}
            variant={view === key ? "default" : "outline"} onClick={() => setView(key)}>
            {views[key].label} ({views[key].tickets.length})
          </Button>
        ))}
        <Button type="button" size="sm" variant="ghost" onClick={() => void load()}>
          Refresh
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      {visible.length === 0 ? (
        <EmptyState title={empty} description="Tickets will appear here as their maintenance status changes." />
      ) : (
        <ul className="bg-card divide-y rounded-xl border">
          {visible.map((ticket) => (
            <li
              key={ticket.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <p className="font-medium">
                  #{ticket.id} · Room {ticket.classroomCode} · {ticket.category}
                </p>
                <p className="text-muted-foreground line-clamp-2 text-sm">
                  {ticket.description}
                </p>
                <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
                  {isTicketStatus(ticket.status) && (
                    <StatusBadge status={ticket.status} />
                  )}
                  <span>{ticket.priority} priority</span>
                  {ticket.assignedWorker && (
                    <span>
                      {ticket.assignedWorker.name}
                      {ticket.assignedWorker.profession &&
                        ` · ${ticket.assignedWorker.profession}`}
                    </span>
                  )}
                </div>
              </div>
              <ButtonLink href={`/app/tickets/${ticket.id}`} variant="outline" size="sm">
                {action}
              </ButtonLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
