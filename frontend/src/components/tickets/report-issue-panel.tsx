"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { TicketIssueForm } from "@/components/tickets/ticket-issue-form";
import { useLiveRefresh } from "@/lib/hooks/use-live-refresh";
import { apiFetch } from "@/lib/api";
import { REPORT_CATEGORIES, type ClassroomSummary, type QuickFixCategory } from "@/lib/tickets/types";

export function ReportIssuePanel({ channel }: { channel: "STANDARD" | "QUICKFIX" }) {
  const [classrooms, setClassrooms] = useState<ClassroomSummary[] | null>(null);
  const [categories, setCategories] = useState<QuickFixCategory[]>(REPORT_CATEGORIES);
  const [error, setError] = useState<string | null>(null);

  const loadOptions = useCallback(async (signal?: AbortSignal) => {
    try {
      const categoriesPath = channel === "QUICKFIX" ? "/api/quickfix/categories" : "/api/tickets/categories";
      const [roomsResponse, categoryResponse] = await Promise.all([
        apiFetch("/api/classrooms", { signal }),
        apiFetch(categoriesPath, { signal }),
      ]);
      if (!roomsResponse.ok || (channel === "QUICKFIX" && !categoryResponse.ok)) {
        throw new Error("Report options are unavailable.");
      }
      const [rooms, options] = await Promise.all([
        roomsResponse.json() as Promise<ClassroomSummary[]>,
        categoryResponse.ok ? categoryResponse.json() as Promise<QuickFixCategory[]> : REPORT_CATEGORIES,
      ]);
      if (signal?.aborted) return;
      setClassrooms(rooms);
      setCategories(channel === "STANDARD" && !options.length ? REPORT_CATEGORIES : options);
      setError(null);
    } catch {
      if (!signal?.aborted) setError("Failed to load classroom or reporting options.");
    }
  }, [channel]);

  useEffect(() => {
    const controller = new AbortController();
    void loadOptions(controller.signal);
    return () => controller.abort();
  }, [loadOptions]);

  useLiveRefresh(loadOptions, { scope: channel });

  if (error && classrooms === null) {
    return <ErrorState title="Could not open the form" description={error} onRetry={() => void loadOptions()} />;
  }
  if (classrooms === null) {
    return <LoadingState label={channel === "QUICKFIX" ? "Loading QuickFix options" : "Loading report form"} />;
  }
  if (channel === "QUICKFIX" && categories.length === 0) {
    return (
      <EmptyState
        title="QuickFix is not available"
        description="There are no approved QuickFix options right now. Use Report issue for other classroom problems."
      />
    );
  }

  return (
    <>
      {error && <p role="status" className="text-sm text-destructive">{error}</p>}
      <TicketIssueForm
        classrooms={classrooms}
        channel={channel}
        categories={categories}
        submitLabel={channel === "QUICKFIX" ? "Submit QuickFix request" : "Submit report"}
        confirmTitle={channel === "QUICKFIX" ? "Send this QuickFix request?" : "Submit this report?"}
        confirmDescription="This creates a maintenance ticket for the selected classroom. You will be able to track it under My tickets."
      />
    </>
  );
}
