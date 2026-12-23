import Link from "next/link";
import { ArrowUpRight, ClipboardCheck, Clock, Sparkles, Wrench } from "lucide-react";
import { EmptyState } from "@/components/feedback/states";
import { ButtonLink } from "@/components/ui/button-link";
import { StatusBadge } from "@/components/ui/status-badge";
import { isTicketStatus } from "@/lib/tickets/status";
import type { WorkerDashboardData } from "@/lib/worker/types";

const PRIORITY_ORDER = ["URGENT", "HIGH", "MEDIUM", "LOW"];

export function WorkerOverview({ data }: { data: WorkerDashboardData }) {
  const { summary } = data;
  const metrics = [
    {
      label: "Active work",
      count: summary.assigned + summary.inProgress,
      href: "/app/oversight",
      icon: Wrench,
    },
    {
      label: "On hold",
      count: summary.awaitingParts + summary.escalated,
      href: "/app/oversight?queue=on_hold",
      icon: Clock,
    },
    {
      label: "Available to claim",
      count: summary.availableToClaim,
      href: "/app/repair-tickets",
      icon: Sparkles,
    },
    {
      label: "Resolved",
      count: summary.resolved,
      href: "/app/repair-tickets?view=history",
      icon: ClipboardCheck,
    },
  ];
  const nextUp = [...data.assignedTickets]
    .sort((a, b) => {
      const rank = (priority: string) => {
        const index = PRIORITY_ORDER.indexOf(priority);
        return index < 0 ? PRIORITY_ORDER.length : index;
      };
      return rank(a.priority) - rank(b.priority);
    })
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {data.maintenanceCoordinator && (
        <p className="text-sm font-medium text-primary">Maintenance Coordinator</p>
      )}
      {data.profession && (
        <p className="text-muted-foreground text-sm font-medium">
          Profession · {data.profession}
        </p>
      )}
      {data.maintenanceCoordinator && (
        <ButtonLink href="/app/work/dispatch">Open maintenance dispatch</ButtonLink>
      )}
      <section
        aria-label="Workload summary"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {metrics.map(({ label, count, href, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            className="bg-card hover:border-primary/50 space-y-2 rounded-xl border p-4 shadow-xs"
          >
            <div className="text-muted-foreground flex items-center gap-2 text-sm">
              <Icon className="text-primary size-4 shrink-0" aria-hidden="true" />
              {label}
            </div>
            <p className="text-3xl font-semibold tabular-nums">{count}</p>
          </Link>
        ))}
      </section>
      <section aria-labelledby="next-repairs" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="next-repairs" className="text-lg font-semibold">
            Next repairs
          </h2>
          <ButtonLink href="/app/oversight" variant="outline" size="sm">
            Open assigned work
          </ButtonLink>
        </div>
        {nextUp.length === 0 ? (
          <EmptyState
            title="No active repairs"
            description="New assignments will appear here."
            action={
              <ButtonLink href="/app/repair-tickets" size="sm">
                Browse available tickets
              </ButtonLink>
            }
          />
        ) : (
          <ul className="bg-card divide-y rounded-xl border">
            {nextUp.map((ticket) => (
              <li key={ticket.id}>
                <Link
                  href={`/app/tickets/${ticket.id}`}
                  className="hover:bg-muted/40 flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      #{ticket.id} · Room {ticket.classroomCode} · {ticket.category}
                    </p>
                    <p className="text-muted-foreground line-clamp-1 text-sm">
                      {ticket.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isTicketStatus(ticket.status) && (
                      <StatusBadge status={ticket.status} />
                    )}
                    <ArrowUpRight className="text-primary size-4" aria-hidden="true" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
