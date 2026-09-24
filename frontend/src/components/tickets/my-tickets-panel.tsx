"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button-link";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { apiFetch } from "@/lib/api";
import { isTicketStatus } from "@/lib/tickets/status";
import type { TicketRecord } from "@/lib/tickets/types";

export function MyTicketsPanel() {
  const [tickets, setTickets] = useState<TicketRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    const response = await apiFetch("/api/tickets");
    if (!response.ok) {
      setError("We could not load your tickets.");
      return;
    }
    setTickets((await response.json()) as TicketRecord[]);
  }

  useEffect(() => {
    void load();
  }, []);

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
            className="flex flex-col gap-2 rounded-lg border border-border/80 bg-card p-4 shadow-xs transition-all hover:border-primary/40 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="space-y-1">
              <p className="font-medium">
                {ticket.classroomCode} · {ticket.category}
              </p>
              <p className="text-sm text-muted-foreground line-clamp-2">{ticket.description}</p>
            </div>
            {isTicketStatus(ticket.status) ? <StatusBadge status={ticket.status} /> : <span>{ticket.status}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
