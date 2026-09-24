"use client";

import { useEffect, useState } from "react";
import { TicketIssueForm } from "@/components/tickets/ticket-issue-form";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { apiFetch } from "@/lib/api";
import type { QrClassroom } from "@/lib/classrooms/types";
import { REPORT_CATEGORIES, type ClassroomSummary } from "@/lib/tickets/types";

export function QrReportForm({ token }: { token: string }) {
  const [classroom, setClassroom] = useState<ClassroomSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "denied" | "missing">("loading");
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const response = await apiFetch(`/api/classrooms/by-qr/${encodeURIComponent(token)}`);
      if (cancelled) {
        return;
      }
      if (response.status === 401) {
        setStatus("denied");
        setError("Sign in is required before a classroom QR can be used.");
        return;
      }
      if (response.status === 403) {
        setStatus("denied");
        setError("This QR is for a classroom you are not assigned to.");
        return;
      }
      if (response.status === 409) {
        setStatus("denied");
        setError("This classroom is inactive.");
        return;
      }
      if (!response.ok) {
        setStatus("missing");
        setError("This QR code is invalid or has been deactivated.");
        return;
      }
      const payload = (await response.json()) as QrClassroom;
      setClassroom({
        id: payload.id,
        code: payload.code,
        label: payload.label,
        building: payload.building,
        floor: payload.floor,
        active: true,
        departmentName: null,
        programName: null,
        yearLabel: null,
        sectionName: null,
      });
      setStatus("ready");
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (status === "loading") {
    return <LoadingState label="Checking classroom access" />;
  }
  if (status !== "ready" || !classroom) {
    return <ErrorState title="Cannot open this classroom" description={error ?? "Access denied."} />;
  }
  if (done) {
    return (
      <p className="rounded-lg border border-border/80 bg-card p-4.5 text-body shadow-xs">
        The report for {classroom.code} was submitted. The classroom on this page stayed locked to the QR you scanned.
      </p>
    );
  }

  return (
    <TicketIssueForm
      classrooms={[classroom]}
      lockedClassroomId={classroom.id}
      channel="STANDARD"
      categories={REPORT_CATEGORIES}
      submitLabel="Submit report"
      confirmTitle="Submit this report?"
      confirmDescription={`This sends a maintenance request for ${classroom.code}.`}
      stayOnPage
      onSubmitted={() => setDone(true)}
    />
  );
}
