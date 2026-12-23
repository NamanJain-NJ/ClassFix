import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type Assignment = {
  id: string;
  workerName: string;
  profession: string | null;
  assignedBy: string;
  assignedAt: string;
  endedAt: string | null;
};

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

export function TicketAssignmentHistory({
  ticketId,
  refreshKey,
}: {
  ticketId: string;
  refreshKey: string | null;
}) {
  const [assignments, setAssignments] = useState<Assignment[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void apiFetch(`/api/tickets/${encodeURIComponent(ticketId)}/assignment-history`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load assignments");
        const history = (await response.json()) as Assignment[];
        if (controller.signal.aborted) return;
        setAssignments(history);
        setError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [ticketId, refreshKey]);

  return (
    <section
      className="bg-card space-y-3 rounded-xl border p-4 shadow-xs sm:p-6"
      aria-labelledby="assignment-history-heading"
    >
      <h3 id="assignment-history-heading" className="font-heading font-semibold">
        Assignment history
      </h3>
      {error ? (
        <p role="status" className="text-muted-foreground text-sm">
          Could not load assignment history.
        </p>
      ) : !assignments ? (
        <p role="status" className="text-muted-foreground text-sm">
          Loading assignments…
        </p>
      ) : assignments.length === 0 ? (
        <p className="text-muted-foreground text-sm">No workers have been assigned.</p>
      ) : (
        <ol className="divide-y">
          {assignments.map((assignment) => (
            <li key={assignment.id} className="flex flex-wrap justify-between gap-2 py-3">
              <div>
                <p className="text-sm font-medium">{assignment.workerName}</p>
                {assignment.profession && (
                  <p className="text-muted-foreground text-sm">{assignment.profession}</p>
                )}
                <p className="text-muted-foreground text-xs">
                  Assigned by {assignment.assignedBy}
                </p>
              </div>
              <div className="text-muted-foreground text-xs">
                <p>Assigned {formatDate(assignment.assignedAt)}</p>
                <p>
                  {assignment.endedAt
                    ? `Ended ${formatDate(assignment.endedAt)}`
                    : "Current assignment"}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
