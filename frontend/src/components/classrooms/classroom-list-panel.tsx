"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { useLiveRefresh } from "@/lib/hooks/use-live-refresh";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import type { ClassroomDetail, SectionSummary } from "@/lib/classrooms/types";

type CatalogOption = { id: string; code: string; name: string };

const emptyCr = { displayName: "", email: "", password: "" };
const emptyProgram = { departmentId: "", code: "", name: "" };
const emptySection = { programId: "", yearLabel: "", name: "" };
const selectClass = "h-9 w-full rounded-lg border border-input bg-background px-2 text-sm";

const createErrors: Record<string, string> = {
  classroom_code_taken: "A classroom with this room code already exists.",
  email_already_exists: "An account with this CR email already exists.",
  section_already_exists: "That section already exists. Select it from the section list.",
  section_not_found: "The selected section is no longer available.",
  program_code_taken: "This department already has a program with that code.",
  department_not_found: "The selected department is no longer available.",
  program_not_found: "The selected program is no longer available.",
};

export function ClassroomListPanel({ canCreatePrograms = false }: { canCreatePrograms?: boolean }) {
  const [rooms, setRooms] = useState<ClassroomDetail[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [sections, setSections] = useState<SectionSummary[]>([]);
  const [programs, setPrograms] = useState<CatalogOption[] | null>(null);
  const [programLoadError, setProgramLoadError] = useState(false);
  const [departments, setDepartments] = useState<CatalogOption[] | null>(null);
  const [departmentLoadError, setDepartmentLoadError] = useState(false);
  const [newProgram, setNewProgram] = useState(emptyProgram);
  const [sectionId, setSectionId] = useState("");
  const [newSection, setNewSection] = useState(emptySection);
  const [newCrs, setNewCrs] = useState<(typeof emptyCr)[]>([]);

  function updateCr(index: number, field: keyof typeof emptyCr, value: string) {
    setNewCrs((current) => current.map((cr, entry) => entry === index ? { ...cr, [field]: value } : cr));
  }

  async function loadOptions(signal?: AbortSignal) {
    await Promise.allSettled([
      apiFetch("/api/admin/sections", { signal }).then(async (response) => {
        if (!response.ok) return;
        const updated = (await response.json()) as SectionSummary[];
        if (!signal?.aborted) setSections(updated);
      }),
      apiFetch("/api/admin/classrooms/programs", { signal }).then(async (response) => {
        if (!response.ok) throw new Error("Could not load programs.");
        const options = (await response.json()) as CatalogOption[];
        if (signal?.aborted) return;
        setPrograms(options);
        setProgramLoadError(false);
      }).catch(() => { if (!signal?.aborted) setProgramLoadError(true); }),
      ...(canCreatePrograms ? [apiFetch("/api/admin/classrooms/departments", { signal }).then(async (response) => {
        if (!response.ok) throw new Error("Could not load departments.");
        const options = (await response.json()) as CatalogOption[];
        if (signal?.aborted) return;
        setDepartments(options);
        setDepartmentLoadError(false);
      }).catch(() => { if (!signal?.aborted) setDepartmentLoadError(true); })] : []),
    ]);
  }

  async function load(signal?: AbortSignal) {
    try {
      const response = await apiFetch("/api/admin/classrooms", { signal });
      if (!response.ok) throw new Error("Classroom lookup failed");
      const updated = (await response.json()) as ClassroomDetail[];
      if (signal?.aborted) return;
      setRooms(updated);
      setLoadError(null);
    } catch {
      if (!signal?.aborted) setLoadError("Could not load classrooms.");
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    void loadOptions(controller.signal);
    return () => controller.abort();
  }, [canCreatePrograms]);

  useLiveRefresh((signal) => Promise.all([load(signal), loadOptions(signal)]), { paused: saving });

  async function onCreate(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await ensureCsrfCookie();
      const creatingProgram = newSection.programId === "new";
      const response = await apiFetch(sectionId || newCrs.length ? "/api/admin/classrooms/setup" : "/api/admin/classrooms", {
        method: "POST",
        body: JSON.stringify({
          code,
          label,
          active: true,
          sectionId: sectionId && sectionId !== "new" ? Number(sectionId) : undefined,
          newSection: sectionId === "new" ? {
            yearLabel: newSection.yearLabel,
            name: newSection.name,
            programId: creatingProgram ? undefined : Number(newSection.programId),
            newProgram: creatingProgram ? { ...newProgram, departmentId: Number(newProgram.departmentId) } : undefined,
          } : undefined,
          newCrs: newCrs.length ? newCrs : undefined,
        }),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        setError(createErrors[failure?.error] ?? "Could not save the classroom setup.");
        return;
      }
      setCode("");
      setLabel("");
      setSectionId("");
      setNewSection(emptySection);
      setNewProgram(emptyProgram);
      setNewCrs([]);
      await Promise.all([load(), loadOptions()]);
    } catch {
      setError("Could not save the classroom setup.");
    } finally {
      setSaving(false);
    }
  }

  if (loadError && rooms === null) {
    return <ErrorState description={loadError} onRetry={() => void load()} />;
  }
  if (rooms === null) {
    return <LoadingState label="Loading classrooms" />;
  }

  const previousRoom = rooms.find((room) =>
    room.sectionAssignments.some((assignment) => assignment.effectiveTo === null && assignment.sectionId === sectionId),
  );

  return (
    <div className="space-y-8">
      {loadError && <p role="status" className="text-sm text-destructive">{loadError}</p>}
      <form className="max-w-lg space-y-4 rounded-xl border border-border bg-card p-4" onSubmit={(event) => void onCreate(event)}>
        <h2 className="font-heading text-heading font-semibold">Add classroom</h2>
        <Field id="code" label="Room code">
          <Input id="code" placeholder="e.g. 210" value={code} onChange={(event) => setCode(event.target.value)} required maxLength={32} />
        </Field>
        <Field id="label" label="Label">
          <Input id="label" placeholder="e.g. Classroom 210" value={label} onChange={(event) => setLabel(event.target.value)} required maxLength={160} />
        </Field>
        <Field id="new-room-section" label="Section allotment">
          <select id="new-room-section" className={selectClass} value={sectionId} onChange={(event) => setSectionId(event.target.value)}>
            <option value="">No section for now</option>
            {sections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.programCode} · {section.yearLabel} · Section {section.name}
              </option>
            ))}
            <option value="new">Create a new section</option>
          </select>
        </Field>
        {previousRoom && (
          <p className="text-sm text-muted-foreground">This will move the section from room {previousRoom.code} to the new classroom.</p>
        )}
        {sectionId === "new" && (
          <fieldset className="space-y-3 rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">New section</legend>
            <Field id="new-room-program" label="Program">
              <select id="new-room-program" className={selectClass} required value={newSection.programId}
                onChange={(event) => setNewSection({ ...newSection, programId: event.target.value })}>
                <option value="">{programLoadError ? "Programs unavailable" :
                  programs === null ? "Loading programs…" :
                    programs.length ? "Select a program" : "No programs available"}</option>
                {programs?.map((program) => (
                  <option key={program.id} value={program.id}>{program.code} · {program.name}</option>
                ))}
                {canCreatePrograms && <option value="new">Create a new program</option>}
              </select>
            </Field>
            {programLoadError && (
              <Button type="button" variant="outline" size="sm" onClick={() => void loadOptions()}>Retry loading programs</Button>
            )}
            {newSection.programId === "new" && (
              <fieldset className="space-y-3 rounded-lg border p-3">
                <legend className="px-1 text-sm font-medium">New program</legend>
                <Field id="new-program-department" label="Department">
                  <select id="new-program-department" className={selectClass} required value={newProgram.departmentId}
                    onChange={(event) => setNewProgram({ ...newProgram, departmentId: event.target.value })}>
                    <option value="">{departmentLoadError ? "Departments unavailable" :
                      departments === null ? "Loading departments…" :
                        departments.length ? "Select a department" : "No departments available"}</option>
                    {departments?.map((department) => (
                      <option key={department.id} value={department.id}>{department.code} · {department.name}</option>
                    ))}
                  </select>
                </Field>
                {departmentLoadError && (
                  <Button type="button" size="sm" variant="outline" onClick={() => void loadOptions()}>Retry loading departments</Button>
                )}
                <Field id="new-program-code" label="Program code">
                  <Input id="new-program-code" required maxLength={32} value={newProgram.code}
                    onChange={(event) => setNewProgram({ ...newProgram, code: event.target.value })} />
                </Field>
                <Field id="new-program-name" label="Program name">
                  <Input id="new-program-name" required maxLength={160} value={newProgram.name}
                    onChange={(event) => setNewProgram({ ...newProgram, name: event.target.value })} />
                </Field>
              </fieldset>
            )}
            <Field id="new-room-year" label="Year">
              <Input id="new-room-year" required maxLength={64} value={newSection.yearLabel}
                onChange={(event) => setNewSection({ ...newSection, yearLabel: event.target.value })} />
            </Field>
            <Field id="new-room-section-name" label="Section name">
              <Input id="new-room-section-name" required maxLength={32} value={newSection.name}
                onChange={(event) => setNewSection({ ...newSection, name: event.target.value })} />
            </Field>
          </fieldset>
        )}
        <Field id="new-cr-count" label="New Class Representatives">
          <select id="new-cr-count" className={selectClass} value={newCrs.length}
            onChange={(event) => setNewCrs(Array.from({ length: Number(event.target.value) }, (_, index) => newCrs[index] ?? emptyCr))}>
            <option value="0">Skip for now</option>
            <option value="1">Create and assign one CR</option>
            <option value="2">Create and assign two CRs</option>
          </select>
        </Field>
        {newCrs.map((cr, index) => (
          <fieldset key={index} className="space-y-3 rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">Class Representative {index + 1}</legend>
            <Field id={`new-cr-name-${index}`} label="Full name">
              <Input id={`new-cr-name-${index}`} required minLength={2} maxLength={120} value={cr.displayName}
                onChange={(event) => updateCr(index, "displayName", event.target.value)} />
            </Field>
            <Field id={`new-cr-email-${index}`} label="Email">
              <Input id={`new-cr-email-${index}`} type="email" autoComplete="off" required maxLength={254} value={cr.email}
                onChange={(event) => updateCr(index, "email", event.target.value)} />
            </Field>
            <Field id={`new-cr-password-${index}`} label="Initial password">
              <Input id={`new-cr-password-${index}`} type="password" autoComplete="new-password" required minLength={8}
                maxLength={128} value={cr.password} onChange={(event) => updateCr(index, "password", event.target.value)} />
            </Field>
          </fieldset>
        ))}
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
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {rooms.map((room) => {
            const section = room.sectionAssignments.find((assignment) => assignment.effectiveTo === null);

            return (
              <li key={room.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div className="min-w-0 space-y-1">
                  <p className="font-medium wrap-break-word text-foreground">
                    {room.code} · {room.label}
                  </p>
                  <p className="text-sm wrap-break-word text-muted-foreground">
                    {section
                      ? `${section.programCode} · ${section.yearLabel} · Section ${section.sectionName}`
                      : "No section assigned"}
                  </p>
                  <p className="text-xs text-muted-foreground">{room.active ? "Active" : "Inactive"}</p>
                </div>
                <ButtonLink href={`/app/classrooms/${room.id}`} variant="outline">
                  Manage
                </ButtonLink>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
