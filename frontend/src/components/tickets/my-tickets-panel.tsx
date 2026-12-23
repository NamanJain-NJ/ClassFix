"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button-link";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { useLiveRefresh } from "@/lib/hooks/use-live-refresh";
import { apiFetch } from "@/lib/api";
import { isTicketStatus } from "@/lib/tickets/status";
import type { TicketRecord } from "@/lib/tickets/types";

export function MyTicketsPanel() {
  const [tickets, setTickets] = useState<TicketRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load(signal?: AbortSignal) {
    try {
      const response = await apiFetch("/api/tickets", { signal });
      if (!response.ok) throw new Error("We could not load your tickets.");
      const result = (await response.json()) as TicketRecord[];
      if (signal?.aborted) return;
      setTickets(result);
      setError(null);
    } catch {
      if (!signal?.aborted) setError("We could not load your tickets.");
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, []);

  useLiveRefresh(load, { intervalMs: 10_000 });

  if (error && tickets === null) {
    return <ErrorState title="Could not load tickets" description={error} onRetry={() => void load()} />;
  }
  if (tickets === null) {
    return <LoadingState label="Loading your tickets" />;
  }
  if (tickets.length === 0) {
    return (
      <EmptyState
        title="No tickets yet"
        description="When you report a classroom problem, it will be listed here."
        action={
          <ButtonLink href="/app/report">Report issue</ButtonLink>
        }
      />
    );
  }

  return (
    <ul className="space-y-3">
      {tickets.map((ticket) => (
        <li key={ticket.id}>
          <Link
            href={`/app/tickets/${ticket.id}`}
            className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="space-y-1">
              <p className="font-medium">
                {ticket.classroomCode} · {ticket.category}
              </p>
              <p className="text-sm text-muted-foreground line-clamp-2">{ticket.description}</p>
              <p className="text-sm text-muted-foreground">
                {ticket.assignedWorker || ticket.assignedWorkerName
                  ? `Assigned worker · ${ticket.assignedWorker?.name ?? ticket.assignedWorkerName}${ticket.assignedWorker?.profession ? ` · ${ticket.assignedWorker.profession}` : ""}`
                  : "Worker assignment pending"}
              </p>
            </div>
            {isTicketStatus(ticket.status) ? <StatusBadge status={ticket.status} /> : <span>{ticket.status}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
