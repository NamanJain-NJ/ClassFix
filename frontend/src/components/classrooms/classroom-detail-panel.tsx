"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { ClassroomQrImage } from "@/components/classrooms/classroom-qr-image";
import { useLiveRefresh } from "@/lib/hooks/use-live-refresh";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import type { UserDetailRecord } from "@/lib/admin/types";
import type { ClassroomDetail, CrAssignment, SectionSummary } from "@/lib/classrooms/types";

export function ClassroomDetailPanel({ classroomId, canDelete = false }: { classroomId: string; canDelete?: boolean }) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [room, setRoom] = useState<ClassroomDetail | null>(null);
  const [sections, setSections] = useState<SectionSummary[]>([]);
  const [crs, setCrs] = useState<CrAssignment[] | null>(null);
  const [crLoadError, setCrLoadError] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);
  const [sectionId, setSectionId] = useState("");
  const [crId, setCrId] = useState("");
  const [assetType, setAssetType] = useState("");
  const [assetId, setAssetId] = useState("");

  async function load(signal?: AbortSignal) {
    try {
      const [roomRes, sectionRes] = await Promise.all([
        apiFetch(`/api/admin/classrooms/${classroomId}`, { signal }),
        apiFetch("/api/admin/sections", { signal }),
      ]);
      if (signal?.aborted) return;
      if (!roomRes.ok) {
        if (roomRes.status === 404) setRoom(null);
        throw new Error("Could not load this classroom.");
      }
      const [detail, updatedSections] = await Promise.all([
        roomRes.json() as Promise<ClassroomDetail>,
        sectionRes.ok ? sectionRes.json() as Promise<SectionSummary[]> : null,
      ]);
      if (signal?.aborted) return;
      setRoom(detail);
      if (updatedSections) setSections(updatedSections);
      setLoadError(null);
    } catch {
      if (!signal?.aborted) setLoadError("Could not load this classroom.");
    }
  }

  async function loadCrs(signal?: AbortSignal) {
    setCrLoadError(false);
    if (!signal) setCrs(null);
    try {
      const response = await apiFetch("/api/admin/classrooms/assignable-crs", { signal });
      if (response.status === 400 || response.status === 404) {
        // Older backends route the dedicated lookup to the numeric classroom endpoint.
        const legacyResponse = await apiFetch("/api/admin/users?role=CR&status=ACTIVE", { signal });
        if (!legacyResponse.ok) throw new Error("Could not load Class Representatives.");
        const users = (await legacyResponse.json()) as UserDetailRecord[];
        if (!signal?.aborted) {
          setCrs(users.filter((user) => user.role === "CR" && user.status === "ACTIVE")
            .map(({ id, displayName, email }) => ({ userId: id, displayName, email })));
        }
        return;
      }
      if (!response.ok) throw new Error("Could not load Class Representatives.");
      const candidates = (await response.json()) as CrAssignment[];
      if (!signal?.aborted) setCrs(candidates);
    } catch {
      if (!signal?.aborted) setCrLoadError(true);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    setRoom(null);
    setLabel(null);
    void load(controller.signal);
    return () => controller.abort();
  }, [classroomId]);

  useEffect(() => {
    const controller = new AbortController();
    void loadCrs(controller.signal);
    return () => controller.abort();
  }, []);

  useLiveRefresh(async (signal) => {
    await Promise.all([load(signal), loadCrs(signal)]);
  }, { paused: mutating || deleting || deleteOpen, scope: classroomId });

  async function mutate(path: string, method: string, body?: unknown) {
    setMutating(true);
    setError(null);
    try {
      await ensureCsrfCookie();
      const response = await apiFetch(path, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!response.ok) throw new Error("The change was not saved.");
      await load();
      if (body && typeof body === "object" && "label" in body) setLabel(null);
      return true;
    } catch {
      setError("The change was not saved.");
      return false;
    } finally {
      setMutating(false);
    }
  }

  async function deleteClassroom() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await ensureCsrfCookie();
      const response = await apiFetch(`/api/admin/classrooms/${classroomId}`, { method: "DELETE" });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        setDeleteError(failure?.error === "classroom_has_tickets"
          ? "This classroom has ticket history. Deactivate it to keep the records."
          : response.status === 409
            ? "Related records prevent deletion. Refresh the classroom and try again."
            : "Could not delete the classroom.");
        return;
      }
      setDeleteOpen(false);
      router.replace("/app/classrooms");
    } catch {
      setDeleteError("Could not delete the classroom.");
    } finally {
      setDeleting(false);
    }
  }

  if (loadError && room === null) {
    return <ErrorState description={loadError} onRetry={() => void load()} />;
  }
  if (room === null) {
    return <LoadingState label="Loading classroom" />;
  }

  const availableCrs = crs?.filter((candidate) =>
    !room.classRepresentatives.some((assigned) => assigned.userId === candidate.userId),
  );
  const selectedCrId = availableCrs?.find((candidate) => candidate.userId === crId)?.userId ?? "";
  const currentSection = room.sectionAssignments.find((row) => row.effectiveTo === null);

  return (
    <div className="space-y-8">
      {loadError && <p role="status" className="text-sm text-destructive">{loadError}</p>}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <section className="space-y-4 rounded-xl border border-border bg-card p-4">
        <h2 className="font-heading text-heading font-semibold">Details</h2>
        <p className="text-sm text-muted-foreground">Room code {room.code} is the campus label, not a login secret.</p>
        <Field id="label" label="Label">
          <Input id="label" value={label ?? room.label} onChange={(event) => setLabel(event.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => void mutate(`/api/admin/classrooms/${room.id}`, "PATCH", { label: label ?? room.label })}>
            Save label
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void mutate(`/api/admin/classrooms/${room.id}`, "PATCH", { active: !room.active })}
          >
            {room.active ? "Deactivate classroom" : "Activate classroom"}
          </Button>
          {canDelete && (
            <Dialog open={deleteOpen} onOpenChange={(open) => {
              if (!deleting) {
                setDeleteOpen(open);
                setDeleteError(null);
              }
            }}>
              <DialogTrigger render={<Button type="button" variant="destructive" />}>
                Delete classroom
              </DialogTrigger>
              <DialogContent showCloseButton={false}>
                <DialogHeader>
                  <DialogTitle>Delete classroom {room.code}?</DialogTitle>
                  <DialogDescription>
                    This permanently removes the classroom, its QR codes, assignments, and registered assets.
                    Class Representative accounts and sections are kept.
                  </DialogDescription>
                </DialogHeader>
                {deleteError && <p role="alert" className="text-sm text-destructive">{deleteError}</p>}
                <DialogFooter>
                  <DialogClose render={<Button type="button" variant="outline" disabled={deleting} />}>
                    Cancel
                  </DialogClose>
                  <Button type="button" variant="destructive" disabled={deleting} onClick={() => void deleteClassroom()}>
                    {deleting ? "Deleting…" : "Delete permanently"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-4">
        <h2 className="font-heading text-heading font-semibold">QR code</h2>
        <p className="text-sm text-muted-foreground">
          Scanning opens this classroom’s report page for its assigned Class Representative. The portal
          prompts for sign-in if the CR has no active session.
        </p>
        {room.qr ? (
          <>
            <ClassroomQrImage value={room.qr.scanUrl} />
            <a href={room.qr.scanUrl} target="_blank" rel="noreferrer" className="block break-all text-sm text-primary hover:underline">
              {room.qr.scanUrl}
            </a>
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

      <section className="space-y-4 rounded-xl border border-border bg-card p-4">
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
            className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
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

      <section className="space-y-4 rounded-xl border border-border bg-card p-4">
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
            className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
            value={selectedCrId}
            disabled={!availableCrs?.length}
            onChange={(event) => setCrId(event.target.value)}
          >
            <option value="">
              {crLoadError ? "CR list unavailable" : !availableCrs ? "Loading CRs…" :
                availableCrs.length ? "Select a CR" : "No additional active CRs"}
            </option>
            {availableCrs?.map((user) => (
              <option key={user.userId} value={user.userId}>
                {user.displayName} ({user.email})
              </option>
            ))}
          </select>
        </Field>
        {crLoadError && (
          <div className="flex items-center gap-2">
            <p role="alert" className="text-sm text-destructive">Could not load Class Representatives.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadCrs()}>
              Retry
            </Button>
          </div>
        )}
        <Button
          type="button"
          disabled={!selectedCrId}
          onClick={() => void mutate(`/api/admin/classrooms/${room.id}/crs`, "POST", { userId: Number(selectedCrId) })}
        >
          Assign CR
        </Button>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5" aria-labelledby="classroom-assets-heading">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="classroom-assets-heading" className="font-heading text-heading font-semibold">Classroom assets</h2>
          <Badge variant="secondary">{room.assets.length} registered</Badge>
        </div>

        {room.assets.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No assets registered in this classroom.</p>
        ) : (
          <div className="overflow-hidden rounded-lg border">
            <Table aria-label="Registered classroom assets" className="min-w-72">
              <TableHeader>
                <TableRow>
                  <TableHead>Equipment type</TableHead>
                  <TableHead>Asset tag</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {room.assets.map((asset) => (
                  <TableRow key={asset.id}>
                    <TableCell className="whitespace-normal font-medium">
                      {/^[A-Z_]+$/.test(asset.assetType) && asset.assetType.length > 2
                        ? asset.assetType.charAt(0) + asset.assetType.slice(1).toLowerCase().replaceAll("_", " ")
                        : asset.assetType}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{asset.identifier}</TableCell>
                    <TableCell>
                      {asset.status === "ACTIVE" ? (
                        <Badge className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">Active</Badge>
                      ) : (
                        <Badge variant="secondary">{asset.status === "RETIRED" ? "Retired" : asset.status}</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <div className="space-y-4 rounded-lg border bg-muted/35 p-4">
          <h3 className="text-base font-semibold">Register an asset</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="assetType" label="Equipment type">
              <Input id="assetType" placeholder="e.g. Projector" value={assetType} onChange={(event) => setAssetType(event.target.value)} />
            </Field>
            <Field id="assetIdentifier" label="Asset tag">
              <Input id="assetIdentifier" placeholder={`e.g. PROJ-${room.code}-01`} value={assetId} onChange={(event) => setAssetId(event.target.value)} />
            </Field>
          </div>
          <Button
            type="button"
            disabled={!assetType || !assetId}
            onClick={() => {
              void mutate(`/api/admin/classrooms/${room.id}/assets`, "POST", {
                assetType,
                identifier: assetId,
              }).then((saved) => {
                if (saved) {
                  setAssetType("");
                  setAssetId("");
                }
              });
            }}
          >
            Register asset
          </Button>
        </div>
      </section>
    </div>
  );
}
