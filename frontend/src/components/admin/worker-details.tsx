import { useEffect, useState } from "react";
import Link from "next/link";
import { Modal, ModalContent, ModalDescription, ModalHeader, ModalTitle } from "@/components/ui/modal";
import type { UserDetailRecord } from "@/lib/admin/types";
import { useLiveRefresh } from "@/lib/hooks/use-live-refresh";
import { apiFetch } from "@/lib/api";
import { AVAILABILITY_LABELS } from "@/lib/worker/professions";

type AssignedTicketSummary = { id: string; classroomCode: string; category: string; status: string };

export function WorkerDetails({ worker, onClose }: { worker: UserDetailRecord; onClose: () => void }) {
  const [tickets, setTickets] = useState<AssignedTicketSummary[] | null>(null);
  const [error, setError] = useState(false);

  async function loadTickets(signal: AbortSignal) {
    try {
      const res = await apiFetch(`/api/admin/users/${encodeURIComponent(worker.id)}/assigned-tickets`, { signal });
      if (!res.ok) throw new Error("Could not load assigned tickets");
      const items = (await res.json()) as AssignedTicketSummary[];
      if (!signal.aborted) {
        setTickets(items);
        setError(false);
      }
    } catch {
      if (!signal.aborted) setError(true);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void loadTickets(controller.signal);
    return () => controller.abort();
  }, [worker.id]);

  useLiveRefresh(loadTickets, { scope: worker.id, intervalMs: 10_000 });

  const details = [
    ["Worker ID", worker.id],
    ["Dispatch access", worker.maintenanceCoordinator ? "Coordinator" : "Technician"],
    ["Employee ID", worker.employeeId],
    ["Email", worker.email],
    ["Contact Number", worker.contactNumber],
    ["Maintenance Unit", worker.maintenanceUnit],
    ["Availability", AVAILABILITY_LABELS[worker.status === "ACTIVE" ? worker.workerAvailability ?? "AVAILABLE" : "UNAVAILABLE"]],
    ["Account Status", worker.status === "ACTIVE" ? "Active" : "Inactive"],
  ];

  return (
    <Modal open onOpenChange={(open) => { if (!open) onClose(); }}>
      <ModalContent size="md">
        <ModalHeader>
          <ModalTitle>{worker.displayName}</ModalTitle>
          <ModalDescription>{worker.profession || "Profession not set"}</ModalDescription>
        </ModalHeader>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          {details.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="wrap-break-word">{value || "—"}</dd>
            </div>
          ))}
        </dl>
        <section className="mt-4 space-y-2 border-t pt-4">
          <h3 className="text-sm font-semibold">Assigned Tickets</h3>
          {error && <p role="alert" className="text-sm text-destructive">Could not load assigned tickets.</p>}
          {!error && !tickets && <p className="text-sm">Loading assigned tickets…</p>}
          {tickets?.length === 0 && <p className="text-sm text-muted-foreground">No active assignments.</p>}
          {Boolean(tickets?.length) && (
            <ul className="max-h-48 space-y-2 overflow-y-auto text-sm">
              {tickets?.map((ticket) => (
                <li key={ticket.id}>
                  <Link href={`/app/tickets/${ticket.id}`} className="text-primary underline-offset-4 hover:underline">
                    #{ticket.id} · Room {ticket.classroomCode} · {ticket.category}
                  </Link>
                  <span className="block text-xs text-muted-foreground">{ticket.status.replaceAll("_", " ")}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </ModalContent>
    </Modal>
  );
}
