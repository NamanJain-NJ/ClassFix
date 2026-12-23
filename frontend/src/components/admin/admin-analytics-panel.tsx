"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, ClipboardList, Clock, RefreshCw, Wrench } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";
import { isTicketStatus, TICKET_STATUS_LABELS } from "@/lib/tickets/status";
import { REPORT_CATEGORIES, type TicketRecord } from "@/lib/tickets/types";

const REFRESH_INTERVAL_MS = 20_000;
const COMPLETED = new Set(["VERIFIED", "CLOSED"]);
const INACTIVE = new Set([...COMPLETED, "CANCELLED", "REJECTED"]);
const CATEGORY_LABELS = new Map(REPORT_CATEGORIES.map(({ code, label }) => [code, label]));
const SHORT_DATE = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const FULL_DATE = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" });

type TicketSnapshot = { tickets: TicketRecord[]; updatedAt: Date };
type Count = { label: string; count: number };

function dayStart(date: Date, offset = 0) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
}

function rankedCounts(tickets: TicketRecord[], labelFor: (ticket: TicketRecord) => string): Count[] {
  const counts = new Map<string, number>();
  for (const ticket of tickets) {
    const label = labelFor(ticket);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts, ([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function Breakdown({ title, rows, total }: { title: string; rows: Count[]; total: number }) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="mb-4 font-semibold">{title}</h2>
      <ul className="space-y-3">
        {rows.map(({ label, count }) => (
          <li key={label}>
            <div className="flex justify-between gap-3 text-sm">
              <span>{label}</span>
              <span className="font-medium tabular-nums">{count}</span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-muted" aria-hidden="true">
              <div className="h-full rounded-full bg-primary/75" style={{ width: `${total ? count / total * 100 : 0}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AdminAnalyticsPanel() {
  const [snapshot, setSnapshot] = useState<TicketSnapshot | null>(null);
  const [period, setPeriod] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const pending = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    if (pending.current) return;
    const request = new AbortController();
    pending.current = request;
    setRefreshing(true);
    try {
      const response = await apiFetch("/api/tickets", { signal: request.signal });
      if (request.signal.aborted) return;
      if (response.status === 401 || response.status === 403) {
        setSnapshot(null);
        setError("Sign in as an administrator to view analytics.");
        return;
      }
      if (!response.ok) throw new Error("Ticket request failed");
      const tickets = (await response.json()) as TicketRecord[];
      if (!request.signal.aborted) {
        setSnapshot({ tickets, updatedAt: new Date() });
        setError(null);
      }
    } catch {
      if (!request.signal.aborted) setError("Could not refresh ticket data.");
    } finally {
      if (pending.current === request) {
        pending.current = null;
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void refresh();
    const refreshWhenVisible = () => {
      if (document.visibilityState !== "hidden") void refresh();
    };
    const interval = window.setInterval(refreshWhenVisible, REFRESH_INTERVAL_MS);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("online", refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("online", refreshWhenVisible);
      pending.current?.abort();
      pending.current = null;
    };
  }, [refresh]);

  const analytics = useMemo(() => {
    if (!snapshot) return null;
    const days = period === "7" ? 7 : 30;
    const firstDay = dayStart(snapshot.updatedAt, 1 - days);
    const nextDay = dayStart(snapshot.updatedAt, 1);
    const dailyCounts = new Map<number, number>();
    const tickets = snapshot.tickets.filter((ticket) => {
      const created = ticket.createdAt ? new Date(ticket.createdAt) : null;
      const inRange = created && created >= firstDay && created < nextDay;
      if (inRange) {
        const key = dayStart(created).getTime();
        dailyCounts.set(key, (dailyCounts.get(key) ?? 0) + 1);
      }
      return period === "all" || inRange;
    });
    const trend = Array.from({ length: days }, (_, index) => {
      const date = dayStart(firstDay, index);
      return { date, count: dailyCounts.get(date.getTime()) ?? 0 };
    });
    const metrics = [
      { label: "Reported tickets", count: tickets.length, icon: ClipboardList },
      { label: "Open backlog", count: tickets.filter((t) => !INACTIVE.has(t.status) && t.status !== "RESOLVED" && t.status !== "VERIFICATION_PENDING").length, icon: Wrench },
      { label: "Awaiting review or verification", count: tickets.filter((t) => t.status === "RESOLVED" || t.status === "VERIFICATION_PENDING").length, icon: Clock },
      { label: "Verified or closed", count: tickets.filter((t) => COMPLETED.has(t.status)).length, icon: CheckCircle2 },
    ];
    return {
      tickets,
      trend,
      metrics,
      statuses: rankedCounts(tickets, (ticket) => isTicketStatus(ticket.status) ? TICKET_STATUS_LABELS[ticket.status] : ticket.status),
      channels: rankedCounts(tickets, (ticket) => ticket.channel === "QUICKFIX" ? "QuickFix" : "Standard"),
      categories: rankedCounts(tickets, (ticket) => CATEGORY_LABELS.get(ticket.category) ?? ticket.category).slice(0, 5),
      classrooms: rankedCounts(tickets, (ticket) => ticket.classroomCode).slice(0, 5),
    };
  }, [snapshot, period]);

  if (!snapshot || !analytics) {
    return error ? <ErrorState title="Analytics unavailable" description={error} onRetry={() => void refresh()} />
      : <LoadingState label="Loading analytics" />;
  }

  const { tickets, trend, metrics, statuses, channels, categories, classrooms } = analytics;
  const peak = Math.max(1, ...trend.map(({ count }) => count));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
        <label className="flex items-center gap-3 text-sm font-medium">
          Reported in
          <select value={period} onChange={(event) => setPeriod(event.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm">
            <option value="all">All time</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-muted-foreground">
            Updated <time dateTime={snapshot.updatedAt.toISOString()}>{snapshot.updatedAt.toLocaleTimeString()}</time>
            <span className="hidden sm:inline"> · Every 20 seconds</span>
          </span>
          <Button type="button" variant="outline" size="sm" disabled={refreshing} onClick={() => void refresh()}>
            <RefreshCw className={refreshing ? "size-4 animate-spin" : "size-4"} aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {error && <p role="status" className="rounded-lg border border-destructive/30 bg-card p-3 text-sm text-destructive">{error} Showing the last successful update.</p>}

      <dl aria-label="Ticket totals" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(({ label, count, icon: Icon }) => (
          <div key={label} className="min-w-0 rounded-xl border bg-card p-4">
            <dt className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
              {label}
            </dt>
            <dd className="mt-3 text-3xl font-semibold tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>

      {tickets.length === 0 ? (
        <EmptyState title="No tickets in this period" description="Reports will appear here as soon as they are submitted." />
      ) : (
        <>
          <section className="rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold">Daily ticket reports</h2>
              <p className="text-sm text-muted-foreground">Last {trend.length} days</p>
            </div>
            <ul aria-label="Ticket report count by day" className="mt-4 flex h-36 items-stretch gap-1 border-b sm:gap-2">
              {trend.map(({ date, count }) => (
                <li key={date.getTime()} className="flex min-w-0 flex-1 items-end" title={`${FULL_DATE.format(date)}: ${count}`}>
                  <span className="sr-only">{FULL_DATE.format(date)}, {count} reports</span>
                  <div className="w-full rounded-t bg-primary/75" aria-hidden="true"
                    style={{ height: `${count / peak * 100}%` }} />
                </li>
              ))}
            </ul>
            <div className="mt-2 flex justify-between text-xs text-muted-foreground">
              <span>{SHORT_DATE.format(trend[0].date)}</span>
              <span>{SHORT_DATE.format(trend[trend.length - 1].date)}</span>
            </div>
          </section>
          <div className="grid gap-4 md:grid-cols-2">
            <Breakdown title="Ticket status" rows={statuses} total={tickets.length} />
            <div className="grid content-start gap-4">
              <Breakdown title="Report channel" rows={channels} total={tickets.length} />
              <Breakdown title="Most reported categories" rows={categories} total={tickets.length} />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Breakdown title="Classrooms with the most reports" rows={classrooms} total={tickets.length} />
            <section className="rounded-xl border bg-card p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">Latest reports</h2>
                <ButtonLink href="/app/oversight" size="sm" variant="outline">Ticket oversight</ButtonLink>
              </div>
              <ul className="divide-y">
                {tickets.slice(0, 5).map((ticket) => (
                  <li key={ticket.id}>
                    <Link href={`/app/tickets/${encodeURIComponent(ticket.id)}`} className="flex items-center gap-2 py-2 text-sm hover:text-primary">
                      <span className="min-w-0 flex-1 truncate">#{ticket.id} · Room {ticket.classroomCode} · {CATEGORY_LABELS.get(ticket.category) ?? ticket.category}</span>
                      {isTicketStatus(ticket.status) && <StatusBadge status={ticket.status} />}
                      <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
