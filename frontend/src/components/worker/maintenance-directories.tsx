"use client";

import { useEffect, useState, type ReactNode } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiFetch } from "@/lib/api";
import type { ClassroomAssetRecord } from "@/lib/admin/types";
import { AVAILABILITY_LABELS, type WorkerAvailability } from "@/lib/worker/professions";

type Worker = {
  id: string;
  displayName: string;
  profession: string | null;
  workerAvailability: WorkerAvailability;
};

function MaintenanceReadTable<T extends { id: string | number }>({
  endpoint,
  name,
  columns,
  searchable,
}: {
  endpoint: string;
  name: string;
  columns: { label: string; render: (row: T) => ReactNode }[];
  searchable: (row: T) => (string | null)[];
}) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void apiFetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load directory");
        const data = (await response.json()) as T[];
        if (!controller.signal.aborted) setRows(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [endpoint]);

  if (error)
    return (
      <ErrorState
        title={`Could not load ${name}`}
        description="Refresh the page to try again."
      />
    );
  if (!rows) return <LoadingState label={`Loading ${name}…`} />;

  const keyword = query.trim().toLowerCase();
  const visible = rows.filter(
    (row) =>
      !keyword || searchable(row).some((value) => value?.toLowerCase().includes(keyword)),
  );

  return (
    <section className="space-y-4" aria-label={name}>
      <Input
        type="search"
        aria-label={`Search ${name}`}
        placeholder={`Search ${name}`}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="max-w-sm"
      />
      {visible.length === 0 ? (
        <EmptyState
          title={keyword ? "No matching results" : `No ${name} available`}
          description={
            keyword
              ? "Try a different search."
              : `Records will appear here when ${name} are available.`
          }
        />
      ) : (
        <div className="bg-card rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map(({ label }) => (
                  <TableHead key={label}>{label}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((row) => (
                <TableRow key={row.id}>
                  {columns.map(({ label, render }) => (
                    <TableCell key={label}>{render(row)}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

export function MaintenanceWorkers() {
  return (
    <MaintenanceReadTable<Worker>
      name="workers"
      endpoint="/api/worker/workers"
      searchable={(worker) => [
        worker.displayName,
        worker.profession,
        AVAILABILITY_LABELS[worker.workerAvailability],
      ]}
      columns={[
        { label: "Worker", render: (worker) => worker.displayName },
        {
          label: "Profession",
          render: (worker) => worker.profession || "Profession not set",
        },
        {
          label: "Availability",
          render: (worker) => (
            <Badge variant="outline">
              {AVAILABILITY_LABELS[worker.workerAvailability]}
            </Badge>
          ),
        },
      ]}
    />
  );
}

export function MaintenanceAssets() {
  return (
    <MaintenanceReadTable<ClassroomAssetRecord>
      name="assets"
      endpoint="/api/worker/assets"
      searchable={(asset) => [
        asset.identifier,
        asset.assetType,
        asset.classroomCode,
        asset.classroomLabel,
        asset.status,
      ]}
      columns={[
        { label: "Asset ID", render: (asset) => asset.identifier },
        { label: "Type", render: (asset) => asset.assetType.replaceAll("_", " ") },
        {
          label: "Classroom",
          render: (asset) => asset.classroomLabel || asset.classroomCode,
        },
        {
          label: "Status",
          render: (asset) => (
            <Badge variant="outline">
              {asset.status === "ACTIVE" ? "Active" : "Retired"}
            </Badge>
          ),
        },
      ]}
    />
  );
}
