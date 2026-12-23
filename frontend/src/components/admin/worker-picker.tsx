import { useEffect, useState } from "react";
import { Field } from "@/components/ui/field";
import type { WorkerAvailability } from "@/lib/worker/professions";
import { apiFetch } from "@/lib/api";
import type { TicketRecord } from "@/lib/tickets/types";
import { AVAILABILITY_LABELS, suggestedProfessions } from "@/lib/worker/professions";

type WorkerOption = {
  id: string;
  displayName: string;
  profession?: string | null;
  workerAvailability?: WorkerAvailability | null;
  status?: string;
  maintenanceCoordinator?: boolean;
};

export function WorkerPicker({ ticket, value, onChange, coordinator = false }: {
  ticket: TicketRecord;
  value: string;
  onChange: (id: string) => void;
  coordinator?: boolean;
}) {
  const [workers, setWorkers] = useState<WorkerOption[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function loadWorkers() {
      try {
        const res = await apiFetch(coordinator ? "/api/worker/dispatch/workers" : "/api/admin/users?role=MAINTENANCE_WORKER&status=ACTIVE", {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Could not load workers");
        const users = (await res.json()) as WorkerOption[];
        if (!controller.signal.aborted) {
          setWorkers(users.filter((worker) => !worker.maintenanceCoordinator && (worker.status === undefined || worker.status === "ACTIVE") && worker.workerAvailability !== "UNAVAILABLE"));
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void loadWorkers();
    return () => controller.abort();
  }, [coordinator]);

  const professions = suggestedProfessions(ticket.assetType, ticket.category, ticket.description);
  const matches = (worker: WorkerOption) =>
    professions.some((profession) => profession.toLowerCase() === worker.profession?.toLowerCase());
  const orderedWorkers = workers?.slice().sort((a, b) =>
    Number(matches(b)) - Number(matches(a)) || a.displayName.localeCompare(b.displayName),
  );

  return (
    <Field id="assign-worker" label="Select Maintenance Worker">
      {professions.length > 0 && (
        <p className="text-xs text-muted-foreground">Suggested profession · {professions.join(" / ")}</p>
      )}
      <select
        id="assign-worker"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required
        disabled={!orderedWorkers?.length}
        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
      >
        <option value="">
          {error ? "Could not load workers" : !orderedWorkers ? "Loading workers…" :
            orderedWorkers.length ? "Select a worker…" : "No eligible maintenance workers"}
        </option>
        {orderedWorkers?.map((worker) => (
          <option key={worker.id} value={worker.id}>
            {worker.displayName} — {worker.profession || "Profession not set"} —{" "}
            {AVAILABILITY_LABELS[worker.workerAvailability ?? "AVAILABLE"]}
            {matches(worker) ? " (Suggested)" : ""}
          </option>
        ))}
      </select>
    </Field>
  );
}
