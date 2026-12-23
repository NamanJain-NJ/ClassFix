"use client";

import Link from "next/link";
import { ArrowUpRight, Building2, Plus, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { useLiveRefresh } from "@/lib/hooks/use-live-refresh";
import { apiFetch } from "@/lib/api";
import { SUMMARY_BUCKETS, type CrOverview } from "@/lib/tickets/types";

function formatWhen(value: string | null): string {
  if (!value) {
    return "";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString();
}

export function CrDashboard() {
  const [data, setData] = useState<CrOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load(signal?: AbortSignal) {
    try {
      const response = await apiFetch("/api/cr/overview", { signal });
      if (!response.ok) throw new Error("We could not load your classroom overview. Try again in a moment.");
      const result = (await response.json()) as CrOverview;
      if (signal?.aborted) return;
      setData(result);
      setError(null);
    } catch {
      if (!signal?.aborted) setError("We could not load your classroom overview. Try again in a moment.");
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, []);

  useLiveRefresh(load, { intervalMs: 10_000 });

  if (error && data === null) {
    return <ErrorState title="Could not load overview" description={error} onRetry={() => void load()} />;
  }
  if (data === null) {
    return <LoadingState label="Loading your classroom overview" />;
  }

  const classrooms = Array.isArray(data.classrooms) ? data.classrooms : [];
  const summary: Record<string, number> = data.summary || {};
  const recentUpdates = Array.isArray(data.recentUpdates) ? data.recentUpdates : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2 rounded-xl border bg-card p-3 shadow-xs sm:p-4">
        <ButtonLink href="/app/report" className="w-full justify-center sm:w-auto">
          <Plus data-icon="inline-start" aria-hidden="true" /> Report issue
        </ButtonLink>
        <ButtonLink href="/app/quickfix" variant="outline" className="w-full justify-center sm:w-auto">
          <Zap data-icon="inline-start" className="text-amber-700 dark:text-amber-300" aria-hidden="true" /> QuickFix request
        </ButtonLink>
        <ButtonLink href="/app/tickets" variant="outline" className="w-full justify-center sm:w-auto">
          My tickets
        </ButtonLink>
      </div>

      <section className="space-y-3" aria-labelledby="classroom-heading">
        <h2 id="classroom-heading" className="font-heading text-heading font-semibold">
          Your classroom
        </h2>
        {classrooms.length === 0 ? (
          <EmptyState
            title="No classroom assigned"
            description="Once an administrator assigns you to a room, it will show up here with the section and department."
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {classrooms.map((room) => (
              <li key={room.id}>
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Building2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      {room.code} · {room.label}
                    </CardTitle>
                    <CardDescription>
                      {room.sectionName
                        ? `Section ${room.sectionName}${room.yearLabel ? ` · ${room.yearLabel}` : ""}`
                        : "Section not mapped yet"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-1 text-sm text-muted-foreground">
                    <p>{room.departmentName ?? "Department not listed"}</p>
                    {room.programName ? <p>{room.programName}</p> : null}
                    {room.building || room.floor ? (
                      <p>
                        {[room.building, room.floor].filter(Boolean).join(" · ")}
                      </p>
                    ) : null}
                    {!room.active ? <p>This classroom is currently inactive.</p> : null}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="summary-heading">
        <h2 id="summary-heading" className="font-heading text-heading font-semibold">
          Ticket summary
        </h2>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
          {SUMMARY_BUCKETS.map((bucket) => (
            <Card key={bucket.key} size="sm">
              <CardHeader>
                <CardDescription>{bucket.label}</CardDescription>
                <CardTitle className="text-3xl tabular-nums">{summary[bucket.key] ?? 0}</CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="updates-heading">
        <h2 id="updates-heading" className="font-heading text-heading font-semibold">
          Recent maintenance updates
        </h2>
        {recentUpdates.length === 0 ? (
          <EmptyState
            title="No updates yet"
            description="When someone works on your reports, the latest notes will appear here."
            action={
              <ButtonLink href="/app/report" variant="outline">
                Report issue
              </ButtonLink>
            }
          />
        ) : (
          <ul className="space-y-2">
            {recentUpdates.map((update) => (
              <li key={`${update.ticketId}-${update.createdAt}`}>
                <Link
                  href={`/app/tickets/${update.ticketId}`}
                  className="flex items-center justify-between gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium wrap-break-word text-foreground">{update.summary}</p>
                    {update.assignedWorker && (
                      <p className="text-sm text-muted-foreground">
                        {update.assignedWorker.name}{update.assignedWorker.profession && ` · ${update.assignedWorker.profession}`}
                      </p>
                    )}
                    <p className="mt-1 text-caption text-muted-foreground">{formatWhen(update.createdAt)}</p>
                  </div>
                  <ArrowUpRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
