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
    <div className="space-y-8">
      <form className="max-w-lg space-y-4 rounded-lg border border-border/80 bg-card p-5 shadow-xs" onSubmit={(event) => void onCreate(event)}>
        <h2 className="font-heading text-heading font-semibold">Add classroom</h2>
        <Field id="code" label="Room code">
          <Input id="code" value={code} onChange={(event) => setCode(event.target.value)} required maxLength={32} />
        </Field>
        <Field id="label" label="Label">
          <Input id="label" value={label} onChange={(event) => setLabel(event.target.value)} required maxLength={160} />
        </Field>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Create classroom"}
        </Button>
      </form>
      {rooms.length === 0 ? (
        <EmptyState title="No classrooms" description="Create a classroom to assign sections and print a QR code." />
      ) : (
        <ul className="divide-y divide-border/60 rounded-lg border border-border/80 bg-card shadow-xs overflow-hidden">
          {rooms.map((room) => (
            <li key={room.id} className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-muted/30 transition-colors">
              <div>
                <p className="font-medium text-foreground text-sm">
                  {room.code} · {room.label}
                </p>
                <p className="text-xs text-muted-foreground">{room.active ? "Active" : "Inactive"}</p>
              </div>
              <ButtonLink href={`/app/classrooms/${room.id}`} variant="outline" size="sm" className="h-8 text-xs font-medium">
                Manage
              </ButtonLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
