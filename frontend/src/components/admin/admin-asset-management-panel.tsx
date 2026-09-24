"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  ExternalLink,
  Package,
  PackageCheck,
  PackageX,
  Pencil,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Modal,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "@/components/ui/modal";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmationDialog } from "@/components/feedback/confirmation-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { notify } from "@/lib/notify";
import type { ClassroomAssetRecord } from "@/lib/admin/types";

export function AdminAssetManagementPanel() {
  const [assets, setAssets] = useState<ClassroomAssetRecord[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Edit Asset Modal
  const [editingAsset, setEditingAsset] = useState<ClassroomAssetRecord | null>(null);
  const [editIdentifier, setEditIdentifier] = useState("");
  const [editAssetType, setEditAssetType] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Status Toggle Confirmation
  const [statusTargetAsset, setStatusTargetAsset] = useState<ClassroomAssetRecord | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  async function loadAssets() {
    try {
      setLoading(true);
      setError(null);
      const res = await apiFetch("/api/admin/assets");
      if (!res.ok) {
        throw new Error("Failed to load assets inventory.");
      }
      const data = (await res.json()) as ClassroomAssetRecord[];
      setAssets(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load assets.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAssets();
  }, []);

  const filteredAssets = useMemo(() => {
    if (!assets) return [];
    return assets.filter((asset) => {
      if (statusFilter !== "ALL" && asset.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesIdentifier = asset.identifier.toLowerCase().includes(q);
        const matchesType = asset.assetType.toLowerCase().includes(q);
        const matchesRoom =
          asset.classroomCode.toLowerCase().includes(q) ||
          (asset.classroomLabel && asset.classroomLabel.toLowerCase().includes(q));
        if (!matchesIdentifier && !matchesType && !matchesRoom) return false;
      }
      return true;
    });
  }, [assets, statusFilter, searchQuery]);

  const activeCount = useMemo(() => {
    return assets ? assets.filter((a) => a.status === "ACTIVE").length : 0;
  }, [assets]);

  const retiredCount = useMemo(() => {
    return assets ? assets.filter((a) => a.status === "RETIRED").length : 0;
  }, [assets]);

  function openEditModal(asset: ClassroomAssetRecord) {
    setEditingAsset(asset);
    setEditIdentifier(asset.identifier);
    setEditAssetType(asset.assetType);
    setEditError(null);
  }

  async function handleEditAsset(e: React.FormEvent) {
    e.preventDefault();
    if (!editingAsset) return;
    setEditError(null);

    try {
      setIsEditing(true);
      await ensureCsrfCookie();
      const res = await apiFetch(`/api/admin/assets/${editingAsset.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          identifier: editIdentifier.trim(),
          assetType: editAssetType.trim(),
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to update asset details.");
      }

      notify({ title: "Asset record updated successfully.", tone: "success" });
      setEditingAsset(null);
      await loadAssets();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to update asset.");
    } finally {
      setIsEditing(false);
    }
  }

  async function handleConfirmToggleStatus() {
    if (!statusTargetAsset) return;
    const nextStatus = statusTargetAsset.status === "ACTIVE" ? "RETIRED" : "ACTIVE";

    try {
      setIsTogglingStatus(true);
      await ensureCsrfCookie();
      const res = await apiFetch(`/api/admin/assets/${statusTargetAsset.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });

      if (!res.ok) {
        throw new Error("Failed to update asset status.");
      }

      notify({
        title: `Asset ${statusTargetAsset.identifier} is now ${nextStatus === "ACTIVE" ? "Active" : "Retired"}.`,
        tone: "success",
      });
      setStatusTargetAsset(null);
      await loadAssets();
    } catch (err) {
      notify({
        title: err instanceof Error ? err.message : "Status update failed.",
        tone: "error",
      });
    } finally {
      setIsTogglingStatus(false);
    }
  }

  if (loading && !assets) {
    return <LoadingState label="Loading asset inventory..." />;
  }

  if (error && !assets) {
    return <ErrorState description={error} onRetry={() => void loadAssets()} />;
  }

  return (
    <div className="space-y-6" data-testid="admin-asset-management-panel">
      {/* Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Inventory</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{assets?.length ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Classroom equipment items</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Equipment</CardTitle>
            <PackageCheck className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{activeCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Available for issue reporting</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Retired Equipment</CardTitle>
            <PackageX className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-muted-foreground">{retiredCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Decommissioned or replaced</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick link banner */}
      <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3 text-xs">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-primary shrink-0" />
          <span>
            To register new physical assets, navigate to the specific classroom under Classrooms.
          </span>
        </div>
        <Link
          href="/app/classrooms"
          className="font-medium text-primary hover:underline flex items-center gap-1 shrink-0"
        >
          Go to Classrooms <ExternalLink className="h-3 w-3" />
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search by tag, type, or classroom..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Status:</span>
          <select
            value={statusFilter}
            aria-label="Filter assets by status"
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-card px-3 py-1 text-xs text-foreground shadow-xs transition-all outline-none hover:border-foreground/30 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="RETIRED">Retired Only</option>
          </select>
        </div>
      </div>

      {/* Assets Table */}
      <div className="rounded-lg border border-border/80 bg-card overflow-hidden shadow-xs">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Asset Tag</TableHead>
              <TableHead>Asset Type</TableHead>
              <TableHead>Assigned Classroom</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAssets.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                  No assets found matching your criteria.
                </TableCell>
              </TableRow>
            ) : (
              filteredAssets.map((asset) => (
                <TableRow key={asset.id} data-testid={`asset-row-${asset.id}`}>
                  <TableCell>
                    <span className="font-mono text-xs font-semibold text-foreground bg-muted px-2 py-1 rounded border border-border">
                      {asset.identifier}
                    </span>
                  </TableCell>

                  <TableCell>
                    <span className="text-sm font-medium text-foreground">{asset.assetType}</span>
                  </TableCell>

                  <TableCell>
                    <Link
                      href={`/app/classrooms/${asset.classroomId}`}
                      className="group inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
                    >
                      <Building2 className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
                      <span>{asset.classroomLabel || `Room ${asset.classroomCode}`}</span>
                    </Link>
                  </TableCell>

                  <TableCell>
                    <Badge
                      variant={asset.status === "ACTIVE" ? "outline" : "secondary"}
                      className={
                        asset.status === "ACTIVE"
                          ? "text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/40 dark:border-emerald-800"
                          : "text-muted-foreground"
                      }
                    >
                      {asset.status === "ACTIVE" ? "Active" : "Retired"}
                    </Badge>
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(asset)}
                        className="h-7.5 px-2.5 text-xs font-medium border-border/80 hover:bg-muted text-foreground gap-1.5"
                      >
                        <Pencil className="h-3 w-3 text-muted-foreground" />
                        <span>Edit</span>
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setStatusTargetAsset(asset)}
                        className={cn(
                          "h-7.5 px-2.5 text-xs font-medium gap-1.5",
                          asset.status === "ACTIVE"
                            ? "border-destructive/30 text-destructive hover:bg-destructive/10 hover:border-destructive"
                            : "border-emerald-500/30 text-emerald-600 hover:bg-emerald-50 hover:border-emerald-500 dark:hover:bg-emerald-950/40 dark:text-emerald-400"
                        )}
                      >
                        {asset.status === "ACTIVE" ? "Retire" : "Reactivate"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Edit Asset Modal */}
      <Modal open={!!editingAsset} onOpenChange={(open) => !open && setEditingAsset(null)}>
        <ModalContent size="md">
          {editingAsset && (
            <form onSubmit={(e) => void handleEditAsset(e)} className="space-y-4">
              <ModalHeader>
                <ModalTitle>Edit Asset Record</ModalTitle>
                <ModalDescription>
                  Update identifier tag or equipment type for {editingAsset.identifier}.
                </ModalDescription>
              </ModalHeader>

              {editError && (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="space-y-3">
                <Field id="edit-asset-tag" label="Asset Tag / Identifier">
                  <Input
                    id="edit-asset-tag"
                    value={editIdentifier}
                    onChange={(e) => setEditIdentifier(e.target.value)}
                    required
                    maxLength={80}
                  />
                </Field>

                <Field id="edit-asset-type" label="Asset Type">
                  <Input
                    id="edit-asset-type"
                    value={editAssetType}
                    onChange={(e) => setEditAssetType(e.target.value)}
                    required
                    maxLength={64}
                  />
                </Field>
              </div>

              <ModalFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingAsset(null)}
                  disabled={isEditing}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isEditing}>
                  {isEditing ? "Saving changes..." : "Save Changes"}
                </Button>
              </ModalFooter>
            </form>
          )}
        </ModalContent>
      </Modal>

      {/* Toggle Status Confirmation Dialog */}
      <ConfirmationDialog
        open={!!statusTargetAsset}
        onOpenChange={(open) => !open && setStatusTargetAsset(null)}
        title={
          statusTargetAsset?.status === "ACTIVE"
            ? `Retire Asset ${statusTargetAsset?.identifier}?`
            : `Reactivate Asset ${statusTargetAsset?.identifier}?`
        }
        description={
          statusTargetAsset?.status === "ACTIVE"
            ? "Retiring this asset will exclude it from ticket reporting until reactivated."
            : "Reactivating this asset makes it available for issue reporting in its assigned room."
        }
        tone={statusTargetAsset?.status === "ACTIVE" ? "destructive" : "default"}
        confirmLabel={statusTargetAsset?.status === "ACTIVE" ? "Retire Asset" : "Reactivate Asset"}
        isConfirming={isTogglingStatus}
        onConfirm={() => handleConfirmToggleStatus()}
      />
    </div>
  );
}
