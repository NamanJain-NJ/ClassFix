"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import type { ClassroomDetail } from "@/lib/classrooms/types";

export function ClassroomListPanel() {
  const [rooms, setRooms] = useState<ClassroomDetail[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setError(null);
    const response = await apiFetch("/api/admin/classrooms");
    if (!response.ok) {
      setError("Could not load classrooms.");
      return;
    }
    setRooms((await response.json()) as ClassroomDetail[]);
  }

  useEffect(() => {
    void load();
  }, []);

  async function onCreate(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await ensureCsrfCookie();
      const response = await apiFetch("/api/admin/classrooms", {
        method: "POST",
        body: JSON.stringify({ code, label, active: true }),
      });
      if (!response.ok) {
        setError("Could not create the classroom. Codes must be unique.");
        return;
      }
      setCode("");
      setLabel("");
      await load();
    } finally {
      setSaving(false);
    }
  }

  if (error && rooms === null) {
    return <ErrorState description={error} onRetry={() => void load()} />;
  }
  if (rooms === null) {
    return <LoadingState label="Loading classrooms" />;
  }

  return (
    <div className="space-y-6">
      {/* Collegiate Operations Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-r from-card via-card to-primary/5 p-6 shadow-xs">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary shadow-xs mb-2">
          <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>CAMPUS FACILITIES · ROOM CONFIGURATION &amp; QR DISPATCH</span>
        </div>
        <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          Classrooms &amp; Learning Spaces Directory
        </h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          Define campus teaching spaces, map academic programs and sections, and generate classroom QR codes for on-site ticket logging.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Add classroom form */}
        <div className="lg:col-span-1">
          <form className="space-y-4 rounded-xl border border-border/80 bg-card p-5 shadow-xs" onSubmit={(event) => void onCreate(event)}>
            <div>
              <h2 className="font-heading text-base font-bold text-foreground">Add Classroom</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Register a new room code and label</p>
            </div>
            <Field id="code" label="Room code">
              <Input id="code" value={code} onChange={(event) => setCode(event.target.value)} required maxLength={32} placeholder="e.g. 205, LAB-3" className="text-xs" />
            </Field>
            <Field id="label" label="Label">
              <Input id="label" value={label} onChange={(event) => setLabel(event.target.value)} required maxLength={160} placeholder="e.g. Lecture Hall B" className="text-xs" />
            </Field>
            {error ? (
              <p className="text-xs text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <Button type="submit" disabled={saving} className="w-full font-semibold shadow-xs">
              {saving ? "Saving…" : "Create Classroom"}
            </Button>
          </form>
        </div>

        {/* Classroom list */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold text-foreground">Configured Classrooms</h2>
            <span className="text-xs text-muted-foreground">{rooms.length} learning spaces</span>
          </div>

          {rooms.length === 0 ? (
            <EmptyState title="No classrooms" description="Create a classroom to assign sections and print a QR code." />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {rooms.map((room) => (
                <li key={room.id} className="group rounded-xl border border-border/80 bg-card p-4 shadow-xs transition-all hover:border-primary/40 hover:shadow-2xs flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold bg-primary/10 text-primary px-2 py-0.5 rounded border border-primary/20">
                        {room.code}
                      </span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${room.active ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground"}`}>
                        {room.active ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-foreground">{room.label}</p>
                      <p className="text-xs text-muted-foreground">Classroom ID #{room.id}</p>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-border/50">
                    <ButtonLink href={`/app/classrooms/${room.id}`} variant="outline" size="sm" className="w-full justify-center text-xs h-8">
                      Manage &amp; QR Code
                    </ButtonLink>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
