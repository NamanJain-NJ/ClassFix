import { useState } from "react";
import { EmptyState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { isTicketStatus } from "@/lib/tickets/status";
import type { TicketRecord } from "@/lib/tickets/types";
import { suggestedProfessions } from "@/lib/worker/professions";
import type { WorkerDashboardData } from "@/lib/worker/types";

export function WorkerTicketBrowser({
  data,
  initialView,
  claimingId,
  onClaim,
}: {
  data: WorkerDashboardData;
  initialView: "available" | "history";
  claimingId: string | null;
  onClaim: (ticket: TicketRecord) => void;
}) {
  const [view, setView] = useState(initialView);
  const [query, setQuery] = useState("");
  const [matchingOnly, setMatchingOnly] = useState(false);
  const isAvailable = view === "available";
  const matchesProfession = (ticket: TicketRecord) =>
    suggestedProfessions(ticket.assetType, ticket.category, ticket.description).some(
      (profession) => profession.toLowerCase() === data.profession?.toLowerCase(),
    );
  const keyword = query.trim().toLowerCase();
  const tickets = (isAvailable ? data.availableToClaim : data.recentHistory).filter(
    (ticket) =>
      (!isAvailable || !matchingOnly || matchesProfession(ticket)) &&
      [
        ticket.id,
        ticket.classroomCode,
        ticket.category,
        ticket.description,
        ticket.assetIdentifier,
      ].some((field) => field?.toLowerCase().includes(keyword)),
  );
  if (isAvailable)
    tickets.sort((a, b) => Number(matchesProfession(b)) - Number(matchesProfession(a)));

  return (
    <section aria-labelledby="worker-tickets-heading" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={isAvailable ? "default" : "outline"}
          aria-pressed={isAvailable}
          onClick={() => setView("available")}
        >
          Available to claim ({data.availableToClaim.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={isAvailable ? "outline" : "default"}
          aria-pressed={!isAvailable}
          onClick={() => setView("history")}
        >
          Recent history ({data.recentHistory.length})
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          aria-label="Search maintenance tickets"
          placeholder="Search by ticket, room, or issue"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="max-w-sm"
        />
        {isAvailable && data.profession && (
          <label className="text-muted-foreground flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={matchingOnly}
              onChange={(event) => setMatchingOnly(event.target.checked)}
            />
            Matches my profession ({data.profession})
          </label>
        )}
      </div>
      <h2 id="worker-tickets-heading" className="text-lg font-semibold">
        {isAvailable ? "Open tickets available to claim" : "Recent repair history"}
      </h2>
      {tickets.length === 0 ? (
        <EmptyState
          title={
            keyword || (isAvailable && matchingOnly)
              ? "No matching tickets"
              : isAvailable
                ? "No open tickets to claim"
                : "No repair history yet"
          }
          description={
            keyword || (isAvailable && matchingOnly)
              ? "Try a different search or clear your filters."
              : isAvailable
                ? "Approved tickets and eligible QuickFix requests will appear here."
                : "Recent completed and previous assignments will appear here."
          }
        />
      ) : (
        <ul className="bg-card divide-y rounded-xl border shadow-xs">
          {tickets.map((ticket) => (
            <li
              key={ticket.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-medium">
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
                  {ticket.channel === "QUICKFIX" && <span>QuickFix</span>}
                  {isAvailable && matchesProfession(ticket) && (
                    <span className="text-primary font-medium">Profession match</span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <ButtonLink
                  href={`/app/tickets/${ticket.id}`}
                  variant="outline"
                  size="sm"
                >
                  View details
                </ButtonLink>
                {isAvailable && ticket.channel === "QUICKFIX" && (
                  <ButtonLink href="/app/quickfix" size="sm">Open QuickFix</ButtonLink>
                )}
                {isAvailable && ticket.channel !== "QUICKFIX" && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={claimingId !== null}
                    onClick={() => onClaim(ticket)}
                  >
                    {claimingId === ticket.id ? "Claiming…" : "Claim ticket"}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
