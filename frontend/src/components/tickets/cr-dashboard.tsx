"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  GraduationCap,
  MapPin,
  PlusCircle,
  QrCode,
  Sparkles,
  Ticket,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { apiFetch } from "@/lib/api";
import { SUMMARY_BUCKETS, type CrOverview } from "@/lib/tickets/types";

function formatWhen(value: string | null): string {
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

const BUCKET_THEMES: Record<
  string,
  { icon: typeof Ticket; bg: string; text: string; border: string }
> = {
  submitted: {
    icon: AlertCircle,
    bg: "bg-blue-500/10 dark:bg-blue-500/20",
    text: "text-blue-700 dark:text-blue-300",
    border: "border-blue-500/30",
  },
  in_progress: {
    icon: Clock,
    bg: "bg-amber-500/10 dark:bg-amber-500/20",
    text: "text-amber-700 dark:text-amber-300",
    border: "border-amber-500/30",
  },
  resolved: {
    icon: CheckCircle2,
    bg: "bg-emerald-500/10 dark:bg-emerald-500/20",
    text: "text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-500/30",
  },
  closed: {
    icon: Wrench,
    bg: "bg-muted dark:bg-muted/80",
    text: "text-muted-foreground",
    border: "border-border",
  },
};

export function CrDashboard() {
  const [data, setData] = useState<CrOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    const response = await apiFetch("/api/cr/overview");
    if (!response.ok) {
      setError("We could not load your classroom overview. Try again in a moment.");
      return;
    }
    setData((await response.json()) as CrOverview);
  }

  useEffect(() => {
    void load();
  }, []);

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
    <div className="space-y-8" data-testid="cr-dashboard">
      {/* Collegiate Institutional Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-r from-card via-card to-primary/5 p-6 shadow-xs sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary shadow-xs mb-3">
          <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>CAMPUS LEARNING SPACES · CLASS REPRESENTATIVE WORKSPACE</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Classroom Facilities &amp; Maintenance Hub
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Report and monitor facilities in your assigned lecture halls, fast-track urgent equipment repairs,
          and verify completed technician interventions before closure.
        </p>

        {/* 3 Interactive Quick-Action Cards */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Link
            href="/app/report"
            className="group relative flex flex-col justify-between rounded-xl border border-primary/30 bg-primary/5 p-4.5 transition-all duration-200 hover:border-primary hover:bg-primary/10 hover:shadow-sm"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                <PlusCircle className="h-5 w-5" />
              </div>
              <h3 className="mt-3 font-semibold text-sm text-foreground group-hover:text-primary transition-colors">
                Report Issue
              </h3>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                Log a new equipment or infrastructure problem in your assigned room.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-primary">
              <span>Report issue</span>
              <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>

          <Link
            href="/app/quickfix"
            className="group relative flex flex-col justify-between rounded-xl border border-amber-500/30 bg-amber-500/5 p-4.5 transition-all duration-200 hover:border-amber-500/60 hover:bg-amber-500/10 hover:shadow-sm dark:bg-amber-500/10"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-600 text-white shadow-xs">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="mt-3 font-semibold text-sm text-foreground group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                QuickFix Rapid Service
              </h3>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                Fast-track urgent, short-duration repairs to on-duty staff.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-amber-700 dark:text-amber-400">
              <span>QuickFix request</span>
              <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>

          <Link
            href="/app/tickets"
            className="group relative flex flex-col justify-between rounded-xl border border-border bg-card p-4.5 transition-all duration-200 hover:border-primary/40 hover:shadow-sm"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-foreground shadow-xs">
                <Ticket className="h-5 w-5" />
              </div>
              <h3 className="mt-3 font-semibold text-sm text-foreground group-hover:text-primary transition-colors">
                My Tickets &amp; Follow-up
              </h3>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                Review technician progress notes and verify fixed equipment.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-semibold text-primary">
              <span>My tickets</span>
              <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>
        </div>
      </div>

      {/* Your Classroom Section */}
      <section className="space-y-4" aria-labelledby="classroom-heading">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="classroom-heading" className="font-heading text-lg font-bold text-foreground sm:text-xl">
              Your Assigned Classrooms
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Academic spaces mapped to your Class Representative credentials
            </p>
          </div>
          {classrooms.length > 0 && (
            <Badge variant="secondary" className="text-xs">
              {classrooms.length} {classrooms.length === 1 ? "Classroom" : "Classrooms"}
            </Badge>
          )}
        </div>

        {classrooms.length === 0 ? (
          <EmptyState
            title="No classroom assigned"
            description="Once an administrator assigns you to a room, it will show up here with the section and department."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {classrooms.map((room) => (
              <div
                key={room.id}
                className="group relative flex flex-col justify-between rounded-xl border border-border/80 bg-card p-5 shadow-xs transition-all hover:border-primary/40 hover:shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-sm font-bold bg-primary/10 text-primary px-2.5 py-1 rounded-md border border-primary/20">
                        {room.code}
                      </span>
                      <div>
                        <h3 className="font-semibold text-base text-foreground leading-tight">
                          {room.label}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {room.sectionName
                            ? `Section ${room.sectionName}${room.yearLabel ? ` · ${room.yearLabel}` : ""}`
                            : "Section not mapped yet"}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={room.active ? "secondary" : "outline"}
                      className={`text-[10px] ${
                        room.active
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                          : "text-muted-foreground"
                      }`}
                    >
                      {room.active ? "Active Room" : "Inactive"}
                    </Badge>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-border/60 text-xs text-muted-foreground">
                    {room.departmentName && (
                      <div className="flex items-center gap-2">
                        <GraduationCap className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                        <span className="truncate">{room.departmentName}</span>
                      </div>
                    )}
                    {room.programName && (
                      <div className="flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                        <span className="truncate">{room.programName}</span>
                      </div>
                    )}
                    {(room.building || room.floor) && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                        <span>{[room.building, room.floor].filter(Boolean).join(" · ")}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between gap-2">
                  <ButtonLink
                    href={`/app/report?classroomId=${room.id}`}
                    size="sm"
                    className="h-8 text-xs font-semibold gap-1.5"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    <span>Report in this Room</span>
                  </ButtonLink>
                  <ButtonLink
                    href="/app/tickets"
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <span>View tickets</span>
                    <ArrowRight className="h-3 w-3 ml-1" />
                  </ButtonLink>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Ticket summary Section */}
      <section className="space-y-4" aria-labelledby="summary-heading">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="summary-heading" className="font-heading text-lg font-bold text-foreground sm:text-xl">
              Ticket Summary
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Current breakdown of classroom maintenance reports
            </p>
          </div>
          <Link
            href="/app/tickets"
            className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
          >
            <span>View all in tickets</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {SUMMARY_BUCKETS.map((bucket) => {
            const count = summary[bucket.key] ?? 0;
            const theme = BUCKET_THEMES[bucket.key] || {
              icon: Ticket,
              bg: "bg-muted",
              text: "text-muted-foreground",
              border: "border-border",
            };
            const Icon = theme.icon;

            return (
              <Link
                key={bucket.key}
                href="/app/tickets"
                className="group rounded-xl border border-border/80 bg-card p-4 transition-all duration-200 hover:border-primary/50 hover:shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground truncate" title={bucket.label}>
                    {bucket.label}
                  </span>
                  <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${theme.bg} ${theme.text}`}>
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                </div>
                <div className="mt-2 text-2xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
                  {count}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recent maintenance updates */}
      <section className="space-y-4" aria-labelledby="updates-heading">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="updates-heading" className="font-heading text-lg font-bold text-foreground sm:text-xl">
              Recent Maintenance Updates
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Live updates recorded by assigned technicians and campus operations
            </p>
          </div>
          {recentUpdates.length > 0 && (
            <Link href="/app/tickets" className="text-xs font-medium text-primary hover:underline">
              Full history
            </Link>
          )}
        </div>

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
          <div className="space-y-2.5">
            {recentUpdates.map((update) => (
              <Link
                key={`${update.ticketId}-${update.createdAt}`}
                href={`/app/tickets/${update.ticketId}`}
                className="group flex items-center justify-between rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40 hover:bg-muted/30 hover:shadow-2xs"
              >
                <div className="min-w-0 flex-1 space-y-1 pr-4">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-primary">
                      #{update.ticketId}
                    </span>
                    <span className="text-xs text-muted-foreground">·</span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {formatWhen(update.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors line-clamp-1">
                    {update.summary}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-xs font-semibold text-primary shrink-0">
                  <span className="hidden sm:inline">View details</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
