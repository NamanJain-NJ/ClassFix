"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, KeyRound, Search, Shield, UserPlus } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { useLiveRefresh } from "@/lib/hooks/use-live-refresh";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { notify } from "@/lib/notify";
import { WorkerDetails } from "@/components/admin/worker-details";
import { WorkerProfileFields } from "@/components/admin/worker-profile-fields";
import { AVAILABILITY_LABELS, type WorkerAvailability } from "@/lib/worker/professions";
import type {
  AdminUserRole,
  AdminUserStatus,
  CreateUserPayload,
  UserDetailRecord,
  WorkerProfile,
} from "@/lib/admin/types";

function displayInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const ROLE_DISPLAY_NAMES: Record<AdminUserRole, string> = {
  CR: "Class Representative",
  MAINTENANCE_WORKER: "Maintenance Worker",
  ADMIN: "Administrator",
};

export function AdminUserManagementPanel({
  currentUserId,
  workerDirectory = false,
  canDesignateCoordinators = true,
  initialWorkerId,
}: {
  currentUserId?: string;
  workerDirectory?: boolean;
  canDesignateCoordinators?: boolean;
  initialWorkerId?: string;
}) {
  const [users, setUsers] = useState<UserDetailRecord[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [accountRole, setAccountRole] = useState("ALL");
  const selectedRole = workerDirectory ? "MAINTENANCE_WORKER" : accountRole;
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [professionFilter, setProfessionFilter] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState<WorkerAvailability | "">(
    "",
  );
  const [viewingWorkerId, setViewingWorkerId] = useState(initialWorkerId);
  const viewingWorker = users?.find(
    (user) => user.role === "MAINTENANCE_WORKER" && user.id === viewingWorkerId,
  );
  const [editProfile, setEditProfile] = useState<WorkerProfile>({});
  const professions = [
    ...new Set(
      users?.flatMap((user) =>
        user.role === "MAINTENANCE_WORKER" && user.profession ? [user.profession] : [],
      ),
    ),
  ].sort();

  // Create User Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreateUserPayload>({
    displayName: "",
    email: "",
    role: "CR",
    password: "",
  });
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Edit User Modal
  const [editingUser, setEditingUser] = useState<UserDetailRecord | null>(null);
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editRole, setEditRole] = useState<AdminUserRole>("CR");
  const [editError, setEditError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  // Toggle Status Confirmation
  const [statusTargetUser, setStatusTargetUser] = useState<UserDetailRecord | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Reset Password Modal
  const [resetTargetUser, setResetTargetUser] = useState<UserDetailRecord | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  const usersEndpoint = workerDirectory
    ? "/api/admin/users?role=MAINTENANCE_WORKER"
    : "/api/admin/users";

  const loadUsers = useCallback(
    (signal?: AbortSignal) =>
      apiFetch(usersEndpoint, { signal })
        .then(async (res) => {
          if (!res.ok)
            throw new Error(
              workerDirectory ? "Could not load workers." : "Could not load users.",
            );
          const data = (await res.json()) as UserDetailRecord[];
          if (!signal?.aborted) {
            setUsers(
              workerDirectory
                ? data.filter((user) => user.role === "MAINTENANCE_WORKER" && !user.maintenanceCoordinator)
                : data.filter((user) => user.role !== "MAINTENANCE_WORKER" || user.maintenanceCoordinator),
            );
            setError(null);
          }
        })
        .catch((failure: unknown) => {
          if (!signal?.aborted)
            setError(
              failure instanceof Error ? failure.message : "Could not load accounts.",
            );
        })
        .finally(() => {
          if (!signal?.aborted) setLoading(false);
        }),
    [usersEndpoint, workerDirectory],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadUsers(controller.signal);
    return () => controller.abort();
  }, [loadUsers]);

  useLiveRefresh(loadUsers, {
    paused: loading || isCreateOpen || Boolean(editingUser || statusTargetUser || resetTargetUser),
    scope: usersEndpoint,
  });

  const filteredUsers = useMemo(() => {
    if (!users) return [];
    return users.filter((u) => {
      if (selectedRole !== "ALL" && u.role !== selectedRole) return false;
      if (selectedStatus !== "ALL" && u.status !== selectedStatus) return false;
      if (workerDirectory) {
        if (professionFilter && (u.profession ?? "__unset") !== professionFilter)
          return false;
        const availability = u.status === "ACTIVE" ? u.workerAvailability : "UNAVAILABLE";
        if (availabilityFilter && (availability ?? "AVAILABLE") !== availabilityFilter)
          return false;
      }
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const matchesName = u.displayName.toLowerCase().includes(query);
        const matchesEmail = u.email.toLowerCase().includes(query);
        const matchesClassroom = u.assignedClassroomCodes.some((code) =>
          code.toLowerCase().includes(query),
        );
        const matchesProfile =
          workerDirectory &&
          [u.id, u.employeeId, u.profession, u.maintenanceUnit].some((field) =>
            field?.toLowerCase().includes(query),
          );
        if (!matchesName && !matchesEmail && !matchesClassroom && !matchesProfile)
          return false;
      }
      return true;
    });
  }, [
    users,
    selectedRole,
    selectedStatus,
    searchQuery,
    professionFilter,
    availabilityFilter,
    workerDirectory,
  ]);

  // Handle Create User
  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);

    if (createForm.password.length < 8) {
      setCreateError("Password must be at least 8 characters long.");
      return;
    }

    try {
      setIsCreating(true);
      await ensureCsrfCookie();
      const res = await apiFetch("/api/admin/users", {
        method: "POST",
        body: JSON.stringify(createForm),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.message === "email_already_exists" || res.status === 409) {
          throw new Error("An account with this email address already exists.");
        }
        if (data?.message === "password_too_short") {
          throw new Error("Password must be at least 8 characters long.");
        }
        throw new Error("Failed to create user account.");
      }

      notify({ title: "User account created successfully.", tone: "success" });
      setIsCreateOpen(false);
      setCreateForm({ displayName: "", email: "", role: "CR", password: "" });
      await loadUsers();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create user.");
    } finally {
      setIsCreating(false);
    }
  }

  // Open Edit User Modal
  function openEditModal(user: UserDetailRecord) {
    setEditingUser(user);
    setEditDisplayName(user.displayName);
    setEditRole(user.role);
    setEditProfile({
      profession: user.profession,
      employeeId: user.employeeId,
      contactNumber: user.contactNumber,
      maintenanceUnit: user.maintenanceUnit,
      workerAvailability: user.workerAvailability,
      maintenanceCoordinator: canDesignateCoordinators ? user.maintenanceCoordinator : undefined,
    });
    setEditError(null);
  }

  // Handle Edit User
  async function handleEditUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setEditError(null);

    try {
      setIsEditing(true);
      await ensureCsrfCookie();
      const res = await apiFetch(`/api/admin/users/${editingUser.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          displayName: editDisplayName.trim(),
          role: editRole,
          ...(workerDirectory || editingUser.maintenanceCoordinator ? editProfile : {}),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.message === "cannot_change_own_role") {
          throw new Error("You cannot change your own administrator role.");
        }
        throw new Error("Failed to update user details.");
      }

      notify({ title: "User details updated successfully.", tone: "success" });
      setEditingUser(null);
      await loadUsers();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to update user.");
    } finally {
      setIsEditing(false);
    }
  }

  // Handle Status Toggle (Activate/Deactivate)
  async function handleConfirmToggleStatus() {
    if (!statusTargetUser) return;
    setStatusError(null);

    const nextStatus: AdminUserStatus =
      statusTargetUser.status === "ACTIVE" ? "DISABLED" : "ACTIVE";

    try {
      setIsTogglingStatus(true);
      await ensureCsrfCookie();
      const res = await apiFetch(`/api/admin/users/${statusTargetUser.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.message === "cannot_deactivate_self") {
          throw new Error("You cannot deactivate your own administrator account.");
        }
        throw new Error("Failed to update user status.");
      }

      notify({
        title: `User has been ${nextStatus === "ACTIVE" ? "activated" : "deactivated"}.`,
        tone: "success",
      });
      setStatusTargetUser(null);
      await loadUsers();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Failed to toggle status.");
      notify({
        title: err instanceof Error ? err.message : "Failed to toggle status.",
        tone: "error",
      });
    } finally {
      setIsTogglingStatus(false);
    }
  }

  // Handle Password Reset
  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTargetUser) return;
    setResetError(null);

    if (newPassword.length < 8) {
      setResetError("Password must be at least 8 characters long.");
      return;
    }

    try {
      setIsResetting(true);
      await ensureCsrfCookie();
      const res = await apiFetch(
        `/api/admin/users/${resetTargetUser.id}/reset-password`,
        {
          method: "POST",
          body: JSON.stringify({ newPassword }),
        },
      );

      if (!res.ok) {
        throw new Error("Failed to reset password.");
      }

      notify({
        title: `Password reset successfully for ${resetTargetUser.displayName}.`,
        tone: "success",
      });
      setResetTargetUser(null);
      setNewPassword("");
    } catch (err) {
      setResetError(err instanceof Error ? err.message : "Password reset failed.");
    } finally {
      setIsResetting(false);
    }
  }

  const supportsDispatch =
    !users?.length || users.some((user) => "maintenanceCoordinator" in user);
  const workerProfilesUnavailable =
    workerDirectory &&
    Boolean(users?.length) &&
    !users?.some((user) => "profession" in user);

  if (loading && !users) {
    return (
      <LoadingState
        label={
          workerDirectory ? "Loading maintenance workers…" : "Loading campus accounts…"
        }
      />
    );
  }

  if (error && !users) {
    return <ErrorState description={error} onRetry={() => void loadUsers()} />;
  }

  return (
    <div
      className="space-y-6"
      data-testid={workerDirectory ? "worker-directory" : "admin-user-management-panel"}
    >
      {workerProfilesUnavailable && (
        <p
          role="status"
          className="bg-card text-muted-foreground rounded-lg border p-4 text-sm"
        >
          Worker profiles require the updated ClassFix backend. Account names are
          available from the current server.
        </p>
      )}
      {/* Header and Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {!workerDirectory && (
          <div className="border-border bg-muted/40 flex flex-wrap gap-1 rounded-lg border p-1">
            <Button
              type="button"
              size="sm"
              variant={selectedRole === "ALL" ? "default" : "ghost"}
              onClick={() => setAccountRole("ALL")}
              className="h-8 text-xs"
            >
              All Users
            </Button>
            <Button
              type="button"
              size="sm"
              variant={selectedRole === "CR" ? "default" : "ghost"}
              onClick={() => setAccountRole("CR")}
              className="h-8 text-xs"
            >
              Class Reps (CR)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={selectedRole === "MAINTENANCE_WORKER" ? "default" : "ghost"}
              onClick={() => setAccountRole("MAINTENANCE_WORKER")}
              className="h-8 text-xs"
            >
              Coordinators
            </Button>
            <Button
              type="button"
              size="sm"
              variant={selectedRole === "ADMIN" ? "default" : "ghost"}
              onClick={() => setAccountRole("ADMIN")}
              className="h-8 text-xs"
            >
              Admins
            </Button>
          </div>
        )}

        {/* Create User Button */}
        <Button
          type="button"
          disabled={workerProfilesUnavailable}
          onClick={() => {
            setCreateForm({
              displayName: "",
              email: "",
              password: "",
              role: workerDirectory ? "MAINTENANCE_WORKER" : "CR",
            });
            setCreateError(null);
            setIsCreateOpen(true);
          }}
          className="shrink-0 gap-1.5"
        >
          <UserPlus className="h-4 w-4" />
          {workerDirectory ? "Add Worker" : "Create User"}
        </Button>
      </div>

      {error && <ErrorState description={error} onRetry={() => void loadUsers()} />}

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="text-muted-foreground absolute top-2.5 left-2.5 h-4 w-4" />
          <Input
            type="search"
            aria-label={workerDirectory ? "Search workers" : "Search users"}
            placeholder={
              workerDirectory
                ? "Search name, profession, or ID"
                : "Search by name, email, or room…"
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-xs">Status:</span>
          <select
            value={selectedStatus}
            aria-label="Filter users by status"
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="border-input bg-background focus:ring-ring h-9 rounded-md border px-3 py-1 text-xs shadow-xs focus:ring-1 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="DISABLED">
              {workerDirectory ? "Inactive Only" : "Disabled Only"}
            </option>
          </select>
        </div>
      </div>

      {workerDirectory && (
        <div className="flex flex-wrap gap-3">
          <select
            aria-label="Filter by profession"
            value={professionFilter}
            onChange={(event) => setProfessionFilter(event.target.value)}
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
          >
            <option value="">All professions</option>
            <option value="__unset">Profession not set</option>
            {professions.map((profession) => (
              <option key={profession}>{profession}</option>
            ))}
          </select>
          <select
            aria-label="Filter by availability"
            value={availabilityFilter}
            onChange={(event) =>
              setAvailabilityFilter(event.target.value as WorkerAvailability | "")
            }
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
          >
            <option value="">All availability</option>
            {Object.entries(AVAILABILITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Users Table */}
      <div className="border-border bg-card overflow-hidden rounded-xl border shadow-xs">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[300px]">
                {workerDirectory ? "Worker" : "User"}
              </TableHead>
              <TableHead>{workerDirectory ? "Profession" : "Role"}</TableHead>
              {workerDirectory && <TableHead>Availability</TableHead>}
              <TableHead>Account status</TableHead>
              <TableHead>
                {workerDirectory ? "Assigned tickets" : "Assignments & Workload"}
              </TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredUsers.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={workerDirectory ? 6 : 5}
                  className="text-muted-foreground h-32 text-center"
                >
                  {workerDirectory
                    ? "No workers match your filters."
                    : "No users match your filters."}
                </TableCell>
              </TableRow>
            ) : (
              filteredUsers.map((user) => {
                const isSelf = currentUserId === user.id;
                const leadership = user.role === "ADMIN" || user.maintenanceCoordinator;
                return (
                  <TableRow key={user.id} data-testid={`user-row-${user.id}`}
                    className={leadership ? "bg-primary/5 hover:bg-primary/10" : undefined}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="border-border h-9 w-9 border">
                          <AvatarFallback className="bg-muted text-xs font-semibold">
                            {displayInitials(user.displayName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-foreground truncate text-sm font-medium">
                              {user.displayName}
                            </span>
                            {isSelf && (
                              <Badge
                                variant="outline"
                                className="border-primary text-primary px-1 py-0 text-[10px]"
                              >
                                You
                              </Badge>
                            )}
                          </div>
                          <p className="text-muted-foreground truncate text-xs">
                            {user.email}
                          </p>
                          {workerDirectory && (
                            <>
                              {user.contactNumber && (
                                <p className="text-muted-foreground text-xs">
                                  {user.contactNumber}
                                </p>
                              )}
                              <p className="text-muted-foreground text-xs">
                                Worker #{user.id}
                                {user.employeeId && ` · Employee ID ${user.employeeId}`}
                              </p>
                            </>
                          )}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      {workerDirectory ? (
                        <div className="space-y-1">
                          <p className="text-sm font-medium">
                            {user.profession || "Profession not set"}
                          </p>
                          {user.maintenanceUnit && (
                            <p className="text-muted-foreground text-xs">
                              {user.maintenanceUnit}
                            </p>
                          )}
                        </div>
                      ) : (
                        <Badge
                          variant={leadership ? "default" : "outline"}
                          className="text-xs font-medium"
                        >
                          {leadership && <Shield className="mr-1 h-3 w-3" aria-hidden="true" />}
                          {user.maintenanceCoordinator ? "Maintenance Coordinator" : ROLE_DISPLAY_NAMES[user.role]}
                        </Badge>
                      )}
                    </TableCell>

                    {workerDirectory && (
                      <TableCell>
                        <Badge variant="outline">
                          {
                            AVAILABILITY_LABELS[
                              user.status === "ACTIVE"
                                ? (user.workerAvailability ?? "AVAILABLE")
                                : "UNAVAILABLE"
                            ]
                          }
                        </Badge>
                      </TableCell>
                    )}

                    <TableCell>
                      <Badge
                        variant={user.status === "ACTIVE" ? "outline" : "destructive"}
                        className={
                          user.status === "ACTIVE"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400"
                            : ""
                        }
                      >
                        {user.status === "ACTIVE"
                          ? "Active"
                          : workerDirectory
                            ? "Inactive"
                            : "Disabled"}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      {workerDirectory ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="font-medium"
                          aria-label={`View ${user.displayName}'s assigned tickets`}
                          onClick={() => setViewingWorkerId(user.id)}
                        >
                          {user.activeTicketCount} active
                        </Button>
                      ) : user.role === "CR" ? (
                        user.assignedClassroomCodes.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {user.assignedClassroomCodes.map((code) => (
                              <span
                                key={code}
                                className="bg-muted text-foreground border-border inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium"
                              >
                                Room {code}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-xs italic">
                            No assigned room
                          </span>
                        )
                      ) : (
                        <span className="text-muted-foreground text-xs">
                          {user.role === "ADMIN"
                            ? "System Administrator"
                            : "Maintenance team lead"}
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={workerProfilesUnavailable}
                          onClick={() => openEditModal(user)}
                          className="h-8 text-xs"
                        >
                          Edit
                        </Button>
                        {workerDirectory && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs"
                            onClick={() => setViewingWorkerId(user.id)}
                          >
                            View
                          </Button>
                        )}

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setResetTargetUser(user);
                            setNewPassword("");
                            setResetError(null);
                          }}
                          className="h-8 gap-1 text-xs"
                          title="Reset Password"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          <span className="hidden md:inline">Reset</span>
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setStatusTargetUser(user);
                            setStatusError(null);
                          }}
                          className={`h-8 text-xs ${
                            user.status === "ACTIVE"
                              ? "text-destructive hover:bg-destructive/10 hover:text-destructive"
                              : "text-emerald-700 hover:bg-emerald-50 hover:text-emerald-700 dark:text-emerald-300 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-200"
                          }`}
                        >
                          {user.status === "ACTIVE" ? "Deactivate" : "Activate"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create User Modal */}
      <Modal open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <ModalContent size="md">
          <form onSubmit={(e) => void handleCreateUser(e)} className="space-y-4">
            <ModalHeader>
              <ModalTitle>
                {workerDirectory ? "Add Maintenance Worker" : "Create New Campus User"}
              </ModalTitle>
              <ModalDescription>
                {workerDirectory
                  ? "Create a worker account and set its maintenance profile."
                  : "Add a Class Representative or administrator."}
              </ModalDescription>
            </ModalHeader>

            {createError && (
              <div className="border-destructive/50 bg-destructive/10 text-destructive flex items-start gap-2 rounded-lg border p-3 text-xs">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <div className="space-y-3">
              <Field id="create-display-name" label="Full Name">
                <Input
                  id="create-display-name"
                  placeholder="e.g. Jane Doe"
                  value={createForm.displayName}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, displayName: e.target.value })
                  }
                  required
                  maxLength={120}
                />
              </Field>

              <Field id="create-email" label="Campus Email Address">
                <Input
                  id="create-email"
                  type="email"
                  placeholder="e.g. jdoe@kiet.edu"
                  value={createForm.email}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, email: e.target.value })
                  }
                  required
                  maxLength={120}
                />
              </Field>

              {!workerDirectory && (
                <Field id="create-role" label="Account Role">
                  <select
                    id="create-role"
                    value={createForm.role}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        role: e.target.value as AdminUserRole,
                      })
                    }
                    className="border-input bg-background focus:ring-ring h-9 w-full rounded-md border px-3 py-1 text-sm shadow-xs focus:ring-1 focus:outline-none"
                  >
                    <option value="CR">Class Representative (CR)</option>
                    <option value="ADMIN">Administrator</option>
                  </select>
                </Field>
              )}

              {workerDirectory && (
                <WorkerProfileFields
                  prefix="create-worker"
                  supportsDispatch={supportsDispatch && canDesignateCoordinators}
                  profile={createForm}
                  onChange={(profile) => setCreateForm({ ...createForm, ...profile })}
                />
              )}

              <Field id="create-password" label="Initial Password (min 8 characters)">
                <Input
                  id="create-password"
                  type="password"
                  placeholder="••••••••"
                  value={createForm.password}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, password: e.target.value })
                  }
                  required
                  minLength={8}
                />
              </Field>
            </div>

            <ModalFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateOpen(false)}
                disabled={isCreating}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? "Creating account..." : "Create Account"}
              </Button>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>

      {viewingWorker && (
        <WorkerDetails
          worker={viewingWorker}
          onClose={() => setViewingWorkerId(undefined)}
        />
      )}

      {/* Edit User Modal */}
      <Modal open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <ModalContent size="md">
          {editingUser && (
            <form onSubmit={(e) => void handleEditUser(e)} className="space-y-4">
              <ModalHeader>
                <ModalTitle>
                  Edit {workerDirectory ? "Worker" : "User"} · {editingUser.displayName}
                </ModalTitle>
                <ModalDescription>Update account and profile details.</ModalDescription>
              </ModalHeader>

              {editError && (
                <div className="border-destructive/50 bg-destructive/10 text-destructive flex items-start gap-2 rounded-lg border p-3 text-xs">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="space-y-3">
                <Field id="edit-display-name" label="Full Name">
                  <Input
                    id="edit-display-name"
                    placeholder="e.g. Jane Doe"
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                    required
                    maxLength={120}
                  />
                </Field>

                {!workerDirectory && !editingUser.maintenanceCoordinator && (
                  <Field id="edit-role" label="Account Role">
                    <select
                      id="edit-role"
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as AdminUserRole)}
                      className="border-input bg-background focus:ring-ring h-9 w-full rounded-md border px-3 py-1 text-sm shadow-xs focus:ring-1 focus:outline-none"
                    >
                      <option value="CR">Class Representative (CR)</option>
                      <option value="ADMIN">Administrator</option>
                    </select>
                  </Field>
                )}
                {editingUser.maintenanceCoordinator && !workerDirectory && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={editProfile.maintenanceCoordinator ?? false}
                      onChange={(event) => setEditProfile({ ...editProfile, maintenanceCoordinator: event.target.checked })}
                    />
                    Maintenance coordinator
                  </label>
                )}
                {workerDirectory && (
                  <WorkerProfileFields
                    prefix="edit-worker"
                    supportsDispatch={supportsDispatch && canDesignateCoordinators}
                    profile={editProfile}
                    onChange={setEditProfile}
                  />
                )}
              </div>

              <ModalFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingUser(null)}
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

      {/* Password Reset Modal */}
      <Modal
        open={!!resetTargetUser}
        onOpenChange={(open) => !open && setResetTargetUser(null)}
      >
        <ModalContent size="md">
          {resetTargetUser && (
            <form onSubmit={(e) => void handleResetPassword(e)} className="space-y-4">
              <ModalHeader>
                <ModalTitle>Reset Password</ModalTitle>
                <ModalDescription>
                  Set a new password for{" "}
                  <span className="text-foreground font-semibold">
                    {resetTargetUser.displayName}
                  </span>{" "}
                  ({resetTargetUser.email}).
                </ModalDescription>
              </ModalHeader>

              {resetError && (
                <div className="border-destructive/50 bg-destructive/10 text-destructive flex items-start gap-2 rounded-lg border p-3 text-xs">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{resetError}</span>
                </div>
              )}

              <div className="space-y-3">
                <Field id="reset-password-input" label="New Password (min 8 characters)">
                  <Input
                    id="reset-password-input"
                    type="password"
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={8}
                    autoFocus
                  />
                </Field>
                <p className="text-muted-foreground text-xs">
                  The user will immediately be able to log in using this password. An
                  audit log entry will be recorded.
                </p>
              </div>

              <ModalFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setResetTargetUser(null)}
                  disabled={isResetting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isResetting}>
                  {isResetting ? "Updating password..." : "Reset Password"}
                </Button>
              </ModalFooter>
            </form>
          )}
        </ModalContent>
      </Modal>

      {/* Toggle Status Confirmation Dialog */}
      <ConfirmationDialog
        open={!!statusTargetUser}
        onOpenChange={(open) => !open && setStatusTargetUser(null)}
        title={
          statusTargetUser?.status === "ACTIVE"
            ? `Deactivate ${statusTargetUser?.displayName}?`
            : `Activate ${statusTargetUser?.displayName}?`
        }
        description={
          statusTargetUser?.status === "ACTIVE"
            ? "Deactivating will immediately prevent this user from logging in or submitting requests. You can reactivate them at any time."
            : "Activating will restore login privileges and system access for this user."
        }
        tone={statusTargetUser?.status === "ACTIVE" ? "destructive" : "default"}
        confirmLabel={
          statusTargetUser?.status === "ACTIVE" ? "Deactivate User" : "Activate User"
        }
        isConfirming={isTogglingStatus}
        onConfirm={() => handleConfirmToggleStatus()}
      >
        {statusError && (
          <p role="alert" className="text-destructive text-sm">
            {statusError}
          </p>
        )}
      </ConfirmationDialog>
    </div>
  );
}
