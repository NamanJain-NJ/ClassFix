"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { ClassroomQrImage } from "@/components/classrooms/classroom-qr-image";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import type { ClassroomDetail, SectionSummary, UserSummary } from "@/lib/classrooms/types";

export function ClassroomDetailPanel({ classroomId }: { classroomId: string }) {
  const [room, setRoom] = useState<ClassroomDetail | null>(null);
  const [sections, setSections] = useState<SectionSummary[]>([]);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [crId, setCrId] = useState("");
  const [assetType, setAssetType] = useState("");
  const [assetId, setAssetId] = useState("");

  async function load() {
    setError(null);
    const [roomRes, sectionRes, userRes] = await Promise.all([
      apiFetch(`/api/admin/classrooms/${classroomId}`),
      apiFetch("/api/admin/sections"),
      apiFetch("/api/admin/users"),
    ]);
    if (!roomRes.ok) {
      setError("Could not load this classroom.");
      return;
    }
    const detail = (await roomRes.json()) as ClassroomDetail;
    setRoom(detail);
    setLabel(detail.label);
    if (sectionRes.ok) {
      setSections((await sectionRes.json()) as SectionSummary[]);
    }
    if (userRes.ok) {
      setUsers((await userRes.json()) as UserSummary[]);
    }
  }

  useEffect(() => {
    void load();
  }, [classroomId]);

  async function mutate(path: string, method: string, body?: unknown) {
    await ensureCsrfCookie();
    const response = await apiFetch(path, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      setError("The change was not saved.");
      return;
    }
    await load();
  }

  if (error && room === null) {
    return <ErrorState description={error} onRetry={() => void load()} />;
  }
  if (room === null) {
    return <LoadingState label="Loading classroom" />;
  }

  const crs = users.filter((user) => user.role === "CR" && user.status === "ACTIVE");
  const currentSection = room.sectionAssignments.find((row) => row.effectiveTo === null);

  return (
    <div className="space-y-8">
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <section className="space-y-4 rounded-lg border border-border/80 bg-card p-5 shadow-xs">
        <h2 className="font-heading text-heading font-semibold">Details</h2>
        <p className="text-sm text-muted-foreground">Room code {room.code} is the campus label, not a login secret.</p>
        <Field id="label" label="Label">
          <Input id="label" value={label} onChange={(event) => setLabel(event.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => void mutate(`/api/admin/classrooms/${room.id}`, "PATCH", { label })}>
            Save label
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void mutate(`/api/admin/classrooms/${room.id}`, "PATCH", { active: !room.active })}
          >
            {room.active ? "Deactivate classroom" : "Activate classroom"}
          </Button>
        </div>
      </section>

      <section className="space-y-4 rounded-lg border border-border/80 bg-card p-5 shadow-xs">
        <h2 className="font-heading text-heading font-semibold">QR code</h2>
        <p className="text-sm text-muted-foreground">
          The QR identifies this classroom. It does not sign anyone in. Only an assigned Class Representative can
          continue after scanning.
        </p>
        {room.qr ? (
          <>
            <ClassroomQrImage value={room.qr.scanUrl} />
            <p className="break-all text-sm text-muted-foreground">{room.qr.scanUrl}</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No active QR. Generate one to print a poster.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => void mutate(`/api/admin/classrooms/${room.id}/qr`, "POST")}>
            {room.qr ? "Regenerate QR" : "Generate QR"}
          </Button>
          {room.qr ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => void mutate(`/api/admin/classrooms/${room.id}/qr/revoke`, "POST")}
            >
              Deactivate QR
            </Button>
          ) : null}
        </div>
      </section>

      <section className="space-y-4 rounded-lg border border-border/80 bg-card p-5 shadow-xs">
        <h2 className="font-heading text-heading font-semibold">Section assignment</h2>
        <p className="text-sm text-muted-foreground">
          Current:{" "}
          {currentSection
            ? `${currentSection.programCode} ${currentSection.yearLabel} ${currentSection.sectionName}`
            : "None"}
        </p>
        <Field id="section" label="Section">
          <select
            id="section"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm focus:ring-2 focus:ring-primary/20 outline-none"
            value={sectionId}
            onChange={(event) => setSectionId(event.target.value)}
          >
            <option value="">Select a section</option>
            {sections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.programCode} {section.yearLabel} {section.name}
              </option>
            ))}
          </select>
        </Field>
        <Button
          type="button"
          disabled={!sectionId}
          onClick={() =>
            void mutate(`/api/admin/classrooms/${room.id}/sections`, "POST", { sectionId: Number(sectionId) })
          }
        >
          Assign section
        </Button>
      </section>

      <section className="space-y-4 rounded-lg border border-border/80 bg-card p-5 shadow-xs">
        <h2 className="font-heading text-heading font-semibold">Authorized CRs</h2>
        <ul className="space-y-2 text-sm">
          {room.classRepresentatives.length === 0 ? (
            <li className="text-muted-foreground">No Class Representatives assigned.</li>
          ) : (
            room.classRepresentatives.map((cr) => (
              <li key={cr.userId} className="flex items-center justify-between gap-2">
                <span>
                  {cr.displayName} ({cr.email})
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void mutate(`/api/admin/classrooms/${room.id}/crs/${cr.userId}`, "DELETE")}
                >
                  Remove
                </Button>
              </li>
            ))
          )}
        </ul>
        <Field id="cr" label="Assign CR">
          <select
            id="cr"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm focus:ring-2 focus:ring-primary/20 outline-none"
            value={crId}
            onChange={(event) => setCrId(event.target.value)}
          >
            <option value="">Select a CR</option>
            {crs.map((user) => (
              <option key={user.id} value={user.id}>
                {user.displayName} ({user.email})
              </option>
            ))}
          </select>
        </Field>
        <Button
          type="button"
          disabled={!crId}
          onClick={() => void mutate(`/api/admin/classrooms/${room.id}/crs`, "POST", { userId: Number(crId) })}
        >
          Assign CR
        </Button>
      </section>

      <section className="space-y-4 rounded-lg border border-border/80 bg-card p-5 shadow-xs">
        <h2 className="font-heading text-heading font-semibold">Assets</h2>
        <ul className="space-y-1 text-sm">
          {room.assets.length === 0 ? (
            <li className="text-muted-foreground">No assets registered.</li>
          ) : (
            room.assets.map((asset) => (
              <li key={asset.id}>
                {asset.identifier} · {asset.assetType} · {asset.status}
              </li>
            ))
          )}
        </ul>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="assetType" label="Type">
            <Input id="assetType" value={assetType} onChange={(event) => setAssetType(event.target.value)} />
          </Field>
          <Field id="assetIdentifier" label="Identifier">
            <Input id="assetIdentifier" value={assetId} onChange={(event) => setAssetId(event.target.value)} />
          </Field>
        </div>
        <Button
          type="button"
          disabled={!assetType || !assetId}
          onClick={() => {
            void mutate(`/api/admin/classrooms/${room.id}/assets`, "POST", {
              assetType,
              identifier: assetId,
            }).then(() => {
              setAssetType("");
              setAssetId("");
            });
          }}
        >
          Register asset
        </Button>
      </section>
    </div>
  );
}
