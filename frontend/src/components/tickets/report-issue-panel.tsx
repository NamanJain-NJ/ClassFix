"use client";

import { useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { TicketIssueForm } from "@/components/tickets/ticket-issue-form";
import { apiFetch } from "@/lib/api";
import { REPORT_CATEGORIES, type ClassroomSummary, type QuickFixCategory } from "@/lib/tickets/types";

export function ReportIssuePanel({ channel }: { channel: "STANDARD" | "QUICKFIX" }) {
  const [classrooms, setClassrooms] = useState<ClassroomSummary[] | null>(null);
  const [categories, setCategories] = useState<QuickFixCategory[]>(REPORT_CATEGORIES);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      try {
        const roomsResponse = await apiFetch("/api/classrooms");
        if (!roomsResponse.ok) {
          if (isMounted) setError("We could not load your assigned classrooms.");
          return;
        }
        const rooms = (await roomsResponse.json()) as ClassroomSummary[];

        if (channel === "QUICKFIX") {
          const categoryResponse = await apiFetch("/api/quickfix/categories");
          if (categoryResponse.ok) {
            const data = (await categoryResponse.json()) as QuickFixCategory[];
            if (isMounted) setCategories(data);
          }
        } else {
          const categoryResponse = await apiFetch("/api/tickets/categories");
          if (categoryResponse.ok) {
            const data = (await categoryResponse.json()) as QuickFixCategory[];
            if (isMounted && data.length > 0) setCategories(data);
          } else {
            if (isMounted) setCategories(REPORT_CATEGORIES);
          }
        }

        if (isMounted) setClassrooms(rooms);
      } catch {
        if (isMounted) setError("Failed to load classroom information.");
      }
    }

    void loadData();

    return () => {
      isMounted = false;
    };
  }, [channel]);

  if (error) {
    return <ErrorState title="Could not open the form" description={error} onRetry={() => window.location.reload()} />;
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
    <TicketIssueForm
      classrooms={classrooms}
      channel={channel}
      categories={categories}
      submitLabel={channel === "QUICKFIX" ? "Submit QuickFix request" : "Submit report"}
      confirmTitle={channel === "QUICKFIX" ? "Send this QuickFix request?" : "Submit this report?"}
      confirmDescription="This creates a maintenance ticket for the selected classroom. You will be able to track it under My tickets."
    />
  );
}
