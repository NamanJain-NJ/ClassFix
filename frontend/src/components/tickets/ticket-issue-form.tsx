"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { AlertCircle, Camera, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ConfirmationDialog } from "@/components/feedback/confirmation-dialog";
import { EmptyState } from "@/components/feedback/states";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { notify } from "@/lib/notify";
import type { AssetOption, ClassroomSummary, QuickFixCategory } from "@/lib/tickets/types";

const selectClassName = "h-9 w-full rounded-lg border border-input bg-background px-2 text-sm";

type TicketIssueFormProps = {
  classrooms: ClassroomSummary[];
  lockedClassroomId?: string;
  channel?: "STANDARD" | "QUICKFIX";
  categories: QuickFixCategory[];
  submitLabel?: string;
  confirmTitle?: string;
  confirmDescription?: string;
  onSubmitted?: (ticketId: string) => void;
  stayOnPage?: boolean;
};

export function TicketIssueForm({
  classrooms,
  lockedClassroomId,
  channel = "STANDARD",
  categories,
  submitLabel = "Submit report",
  confirmTitle = "Submit maintenance report?",
  confirmDescription = "This creates a maintenance ticket in SUBMITTED status for the selected classroom.",
  onSubmitted,
  stayOnPage = false,
}: TicketIssueFormProps) {
  const router = useRouter();
  const activeRooms = classrooms.filter((room) => room.active);

  const [classroomId, setClassroomId] = useState(lockedClassroomId ?? activeRooms[0]?.id ?? "");
  const [isQuickFix, setIsQuickFix] = useState(channel === "QUICKFIX");
  const [category, setCategory] = useState(categories[0]?.code ?? "OTHER");
  const [assetId, setAssetId] = useState("");
  const [assets, setAssets] = useState<AssetOption[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [priority, setPriority] = useState("MEDIUM");
  const [description, setDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const selected = classrooms.find((room) => room.id === classroomId);

  // Load registered classroom assets whenever classroomId changes
  useEffect(() => {
    let isMounted = true;
    async function loadAssets() {
      if (!classroomId) {
        setAssets([]);
        setAssetId("");
        return;
      }
      setLoadingAssets(true);
      try {
        const res = await apiFetch(`/api/classrooms/${classroomId}/assets`);
        const data = res.ok ? ((await res.json()) as AssetOption[]) : [];
        if (isMounted) {
          setAssets(data);
          setAssetId("");
        }
      } catch {
        if (isMounted) {
          setAssets([]);
        }
      } finally {
        if (isMounted) {
          setLoadingAssets(false);
        }
      }
    }

    void loadAssets();

    return () => {
      isMounted = false;
    };
  }, [classroomId]);

  if (activeRooms.length === 0) {
    return (
      <EmptyState
        title="No classroom assigned"
        description="You can only report problems for classrooms you are assigned to. Ask an administrator if this looks wrong."
      />
    );
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      setFilePreview(null);
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Only JPEG, PNG, or WebP images are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Photo must be smaller than 5MB.");
      return;
    }
    setError(null);
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      setFilePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  }

  function removeFile() {
    setSelectedFile(null);
    setFilePreview(null);
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!description.trim()) {
      setError("Please describe the issue in detail.");
      return;
    }
    setConfirmOpen(true);
  }

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      await ensureCsrfCookie();
      const response = await apiFetch("/api/tickets", {
        method: "POST",
        body: JSON.stringify({
          classroomId,
          category,
          priority,
          description: description.trim(),
          channel: isQuickFix ? "QUICKFIX" : "STANDARD",
          assetId: assetId ? assetId : undefined,
        }),
      });

      if (response.status === 409) {
        setError("A similar ticket was recently submitted for this classroom. Please wait a couple of minutes before submitting again.");
        setConfirmOpen(false);
        return;
      }

      if (!response.ok) {
        setError("The report was not saved. You can only report for classrooms assigned to you.");
        setError("The report could not be submitted. Please verify that you are assigned to this classroom.");
        setConfirmOpen(false);
        return;
      }

      const ticket = (await response.json()) as { id: string };
      notify({ title: "Report submitted", description: "Maintenance can now see this request.", tone: "success" });

      // Upload optional photo if provided
      if (selectedFile) {
        try {
          const formData = new FormData();
          formData.append("file", selectedFile);
          await apiFetch(`/api/tickets/${ticket.id}/attachments`, {
            method: "POST",
            body: formData,
          });
        } catch {
          // If attachment fails, ticket is still created
        }
      }

      notify({
        title: "Report submitted",
        description: `Ticket #${ticket.id} was created with initial status Submitted.`,
        tone: "success",
      });

      setConfirmOpen(false);
      onSubmitted?.(ticket.id);
      if (!stayOnPage) {
        router.push(`/app/tickets/${ticket.id}`);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <form className="max-w-2xl space-y-6" onSubmit={onSubmit}>
        {/* Academic Location & Context Block */}
        <div className="rounded-lg border border-border/80 bg-card p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-foreground">Classroom & Academic Location</h3>
            <Badge variant="outline" className="text-xs">Required</Badge>
          </div>

          {lockedClassroomId && selected ? (
            <div className="rounded-lg bg-muted/50 p-3">
              <p className="font-heading text-lg font-semibold text-foreground">
                {selected.code} · {selected.label}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">This classroom is locked for this report.</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Classroom locked from QR code or room link.
              </p>
            </div>
          ) : (
            <Field id="classroom" label="Which classroom?">
              <select
                id="classroom"
                className={selectClassName}
                value={classroomId}
                onChange={(event) => setClassroomId(event.target.value)}
                required
              >
                {activeRooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.code} · {room.label}
                    {room.sectionName ? ` · Section ${room.sectionName}` : ""}
                  </option>
                ))}
              </select>
            </Field>
          )}

          {/* Context Details Grid: Department, Program, Section */}
          {selected && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-2 border-t border-border/60 text-xs">
              <div>
                <span className="font-medium text-muted-foreground block">Department</span>
                <span className="text-foreground font-medium">{selected.departmentName || "Not assigned"}</span>
              </div>
              <div>
                <span className="font-medium text-muted-foreground block">Program / Branch</span>
                <span className="text-foreground font-medium">
                  {selected.programName ? `${selected.programName}${selected.yearLabel ? ` (${selected.yearLabel})` : ""}` : "Not assigned"}
                </span>
              </div>
              <div>
                <span className="font-medium text-muted-foreground block">Section</span>
                <span className="text-foreground font-medium">
                  {selected.sectionName ? `Section ${selected.sectionName}` : "Not assigned"}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Issue Details Block */}
        <div className="rounded-lg border border-border/80 bg-card p-5 shadow-xs space-y-5">
          <h3 className="text-base font-semibold text-foreground">Issue Details</h3>

          {/* QuickFix Channel Option */}
          <div className="flex items-start gap-3 rounded-lg border border-border/80 bg-muted/30 p-3">
            <input
              type="checkbox"
              id="quickfix-toggle"
              checked={isQuickFix}
              onChange={(e) => setIsQuickFix(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-input text-primary focus:ring-primary"
            />
            <label htmlFor="quickfix-toggle" className="text-sm cursor-pointer select-none">
              <span className="font-medium text-foreground block">QuickFix Request</span>
              <span className="text-xs text-muted-foreground block">
                Flag this issue for accelerated handling under the institutional QuickFix SLA policy.
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Category */}
            <Field id="category" label="Issue Category" hint="Select the primary issue type">
              <select
                id="category"
                className={selectClassName}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                required
              >
                {categories.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
            </Field>

            {/* Affected Asset */}
            <Field
              id="asset"
              label="Affected Asset"
              hint={loadingAssets ? "Loading assets..." : "Select registered classroom equipment"}
            >
              <select
                id="asset"
                className={selectClassName}
                value={assetId}
                onChange={(event) => setAssetId(event.target.value)}
                disabled={loadingAssets}
              >
                <option value="">General / Classroom-wide</option>
                {assets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.identifier} ({asset.assetType})
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {/* Priority / Urgency */}
          <Field id="priority" label="Priority / Urgency">
            <select
              id="priority"
              className={selectClassName}
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
            >
              <option value="LOW">Low — Can be addressed during routine maintenance</option>
              <option value="MEDIUM">Medium — Impairs classroom function but class can continue</option>
              <option value="HIGH">High — Disables instructional capability (lecture disrupted)</option>
              <option value="URGENT">Urgent — Safety hazard or critical classroom failure</option>
            </select>
          </Field>

          {/* Description */}
          <Field
            id="description"
            label="Issue Description"
            hint={`${description.length}/4000 characters`}
          >
            <Textarea
              id="description"
              required
              minLength={5}
              maxLength={4000}
              rows={4}
              placeholder="Provide a clear description of the defect, location in the room, and when it occurred..."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </Field>

          {/* Optional Photo Attachment */}
          <div className="space-y-2">
            <span className="text-sm font-medium text-foreground flex items-center gap-1.5">
              <Camera className="h-4 w-4 text-muted-foreground" />
              Optional Supporting Photo
            </span>
            <p className="text-xs text-muted-foreground">
              Attach a clear photo of the damaged asset or problem (JPEG, PNG, or WebP up to 5MB).
            </p>

            {filePreview ? (
              <div className="relative inline-block mt-2 rounded-lg border border-border overflow-hidden">
                <Image
                  src={filePreview}
                  alt="Preview"
                  width={160}
                  height={120}
                  unoptimized
                  className="h-28 w-40 object-cover"
                />
                <button
                  type="button"
                  onClick={removeFile}
                  className="absolute top-1 right-1 rounded-full bg-background/80 p-1 text-destructive hover:bg-background"
                  aria-label="Remove photo"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                <div className="bg-background/90 px-2 py-0.5 text-[10px] text-muted-foreground truncate max-w-[160px]">
                  {selectedFile?.name}
                </div>
              </div>
            ) : (
              <label className="flex items-center gap-2 cursor-pointer w-fit rounded-md border border-input bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-accent transition-colors">
                <Upload className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Upload photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={onFileChange}
                />
              </label>
            )}
          </div>
        </div>

        {/* Error notification */}
        {error ? (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* Submit Button */}
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={saving} className="px-6">
            {saving ? "Submitting..." : (isQuickFix ? "Submit QuickFix request" : submitLabel)}
          </Button>
        </div>
      </form>

      {/* Confirmation Dialog */}
      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={confirmTitle}
        description={confirmDescription}
        confirmLabel="Confirm submission"
        isConfirming={saving}
        onConfirm={() => void submit()}
      />
    </>
  );
}
