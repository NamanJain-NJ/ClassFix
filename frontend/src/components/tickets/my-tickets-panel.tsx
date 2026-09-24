"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Clock, PlusCircle, Search, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { apiFetch } from "@/lib/api";
import { isTicketStatus, type TicketStatus } from "@/lib/tickets/status";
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

type FilterTab = "ALL" | "ACTIVE" | "VERIFY" | "COMPLETED";

export function MyTicketsPanel() {
  const [tickets, setTickets] = useState<TicketRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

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
        description="When you report a classroom problem, it will be listed here with live updates from technicians."
        action={
          <ButtonLink href="/app/report">Report issue</ButtonLink>
        }
      />
    );
  }

  const filteredTickets = tickets.filter((ticket) => {
    // Tab filter
    if (activeTab === "ACTIVE") {
      if (["RESOLVED", "VERIFIED", "CLOSED", "CANCELLED", "REJECTED"].includes(ticket.status)) {
        return false;
      }
    } else if (activeTab === "VERIFY") {
      if (ticket.status !== "VERIFICATION_PENDING" && ticket.status !== "RESOLVED") {
        return false;
      }
    } else if (activeTab === "COMPLETED") {
      if (!["RESOLVED", "VERIFIED", "CLOSED"].includes(ticket.status)) {
        return false;
      }
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = ticket.id.toLowerCase().includes(q);
      const matchRoom = (ticket.classroomCode || "").toLowerCase().includes(q) || (ticket.classroomLabel || "").toLowerCase().includes(q);
      const matchCategory = (ticket.category || "").toLowerCase().includes(q);
      const matchDesc = (ticket.description || "").toLowerCase().includes(q);
      return matchId || matchRoom || matchCategory || matchDesc;
    }

    return true;
  });

  return (
    <div className="space-y-6">
      {/* Collegiate Operations Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-r from-card via-card to-primary/5 p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary shadow-xs mb-2">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>CAMPUS FACILITIES · ISSUE TRACKER</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Classroom Maintenance Tickets
            </h1>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              Follow real-time status updates, view worker notes, and verify resolutions.
            </p>
          </div>
          <ButtonLink href="/app/report" className="gap-1.5 shrink-0 shadow-xs font-semibold">
            <PlusCircle className="h-4 w-4" />
            <span>Report New Issue</span>
          </ButtonLink>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1 rounded-lg border border-border/80 bg-muted/50 p-1 shadow-2xs">
          <Button
            type="button"
            size="sm"
            variant={activeTab === "ALL" ? "default" : "ghost"}
            onClick={() => setActiveTab("ALL")}
            className="text-xs h-8 font-medium"
          >
            All ({tickets.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === "ACTIVE" ? "default" : "ghost"}
            onClick={() => setActiveTab("ACTIVE")}
            className="text-xs h-8 font-medium"
          >
            Active In Progress
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === "VERIFY" ? "default" : "ghost"}
            onClick={() => setActiveTab("VERIFY")}
            className="text-xs h-8 font-medium"
          >
            Awaiting Verification
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === "COMPLETED" ? "default" : "ghost"}
            onClick={() => setActiveTab("COMPLETED")}
            className="text-xs h-8 font-medium"
          >
            Completed
          </Button>
        </div>

        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search tickets, rooms, categories..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-xs"
          />
        </div>
      </div>

      {/* Ticket List */}
      {filteredTickets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground bg-card/50">
          <Ticket className="mx-auto h-8 w-8 text-muted-foreground/50 mb-2" />
          <p className="text-sm font-semibold text-foreground">No matching tickets</p>
          <p className="text-xs text-muted-foreground mt-1">Try clearing your search query or switching tabs.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {filteredTickets.map((ticket) => (
            <li key={ticket.id}>
              <Link
                href={`/app/tickets/${ticket.id}`}
                className="group flex flex-col gap-3 rounded-xl border border-border/80 bg-card p-4.5 shadow-xs transition-all duration-200 hover:border-primary/50 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1.5 min-w-0 flex-1 pr-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold bg-primary/10 text-primary px-2 py-0.5 rounded border border-primary/20">
                      #{ticket.id}
                    </span>
                    <span className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                      Room {ticket.classroomCode} · {ticket.category}
                    </span>
                    {ticket.channel === "QUICKFIX" && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                        QuickFix
                      </span>
                    )}
                    {ticket.priority && (
                      <Badge
                        variant={
                          ticket.priority === "HIGH" || ticket.priority === "URGENT"
                            ? "destructive"
                            : ticket.priority === "MEDIUM"
                            ? "secondary"
                            : "outline"
                        }
                        className="text-[10px] py-0 px-1.5"
                      >
                        {ticket.priority}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {ticket.description}
                  </p>
                  <div className="flex items-center gap-2 pt-0.5 text-[11px] text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    <span>Reported {formatRelativeTime(ticket.createdAt)}</span>
                    {ticket.assignedWorkerName && (
                      <span>· Assigned to <strong>{ticket.assignedWorkerName}</strong></span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 border-t border-border/40 sm:pt-0 sm:border-0">
                  {isTicketStatus(ticket.status) ? (
                    <StatusBadge status={ticket.status as TicketStatus} />
                  ) : (
                    <span className="text-xs font-medium text-muted-foreground">{ticket.status}</span>
                  )}
                  <ArrowRight className="h-4 w-4 text-primary transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
