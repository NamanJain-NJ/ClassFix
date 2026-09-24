"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  KeyRound,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import type { AdminUserRole, AdminUserStatus, CreateUserPayload, UserDetailRecord } from "@/lib/admin/types";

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

export function AdminUserManagementPanel({ currentUserId }: { currentUserId?: string }) {
  const [users, setUsers] = useState<UserDetailRecord[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [selectedRole, setSelectedRole] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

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

  async function loadUsers() {
    try {
      setLoading(true);
      setError(null);
      const res = await apiFetch("/api/admin/users");
      if (!res.ok) {
        throw new Error("Could not load users list.");
      }
      const data = (await res.json()) as UserDetailRecord[];
      setUsers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    if (!users) return [];
    return users.filter((u) => {
      if (selectedRole !== "ALL" && u.role !== selectedRole) return false;
      if (selectedStatus !== "ALL" && u.status !== selectedStatus) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = u.displayName.toLowerCase().includes(query);
        const matchesEmail = u.email.toLowerCase().includes(query);
        const matchesClassroom = u.assignedClassroomCodes.some((code) =>
          code.toLowerCase().includes(query)
        );
        if (!matchesName && !matchesEmail && !matchesClassroom) return false;
      }
      return true;
    });
  }, [users, selectedRole, selectedStatus, searchQuery]);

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

    const nextStatus: AdminUserStatus = statusTargetUser.status === "ACTIVE" ? "DISABLED" : "ACTIVE";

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
      const res = await apiFetch(`/api/admin/users/${resetTargetUser.id}/reset-password`, {
        method: "POST",
        body: JSON.stringify({ newPassword }),
      });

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

  if (loading && !users) {
    return <LoadingState label="Loading campus accounts..." />;
  }

  if (error && !users) {
    return <ErrorState description={error} onRetry={() => void loadUsers()} />;
  }

  return (
    <div className="space-y-6" data-testid="admin-user-management-panel">
      {/* Header and Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Role Tabs - Standardized Segmented Control */}
        <div className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-muted/50 p-1">
          <Button
            type="button"
            size="sm"
            variant={selectedRole === "ALL" ? "default" : "ghost"}
            onClick={() => setSelectedRole("ALL")}
            className={cn("text-xs h-8 font-medium", selectedRole === "ALL" && "font-semibold shadow-xs")}
          >
            All Accounts
          </Button>
          <Button
            type="button"
            size="sm"
            variant={selectedRole === "CR" ? "default" : "ghost"}
            onClick={() => setSelectedRole("CR")}
            className={cn("text-xs h-8 font-medium", selectedRole === "CR" && "font-semibold shadow-xs")}
          >
            Class Reps (CR)
          </Button>
          <Button
            type="button"
            size="sm"
            variant={selectedRole === "MAINTENANCE_WORKER" ? "default" : "ghost"}
            onClick={() => setSelectedRole("MAINTENANCE_WORKER")}
            className={cn("text-xs h-8 font-medium", selectedRole === "MAINTENANCE_WORKER" && "font-semibold shadow-xs")}
          >
            Maintenance Staff
          </Button>
          <Button
            type="button"
            size="sm"
            variant={selectedRole === "ADMIN" ? "default" : "ghost"}
            onClick={() => setSelectedRole("ADMIN")}
            className={cn("text-xs h-8 font-medium", selectedRole === "ADMIN" && "font-semibold shadow-xs")}
          >
            Admins
          </Button>
        </div>

        {/* Create User Button */}
        <Button
          type="button"
          onClick={() => {
            setCreateError(null);
            setIsCreateOpen(true);
          }}
          className="gap-1.5 shrink-0 h-9"
        >
          <UserPlus className="h-4 w-4" />
          Create User
        </Button>
      </div>

      {/* Filter and Search Bar - Perfectly Aligned */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search by name, email, or room..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Status:</span>
          <select
            value={selectedStatus}
            aria-label="Filter users by status"
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="h-9 rounded-md border border-input bg-card px-3 py-1 text-xs text-foreground shadow-xs transition-all outline-none hover:border-foreground/30 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="DISABLED">Disabled Only</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-lg border border-border/80 bg-card overflow-hidden shadow-xs">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[300px]">User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Assignments & Workload</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredUsers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                  No users found matching your filters.
                </TableCell>
              </TableRow>
            ) : (
              filteredUsers.map((user) => {
                const isSelf = currentUserId === user.id;
                return (
                  <TableRow key={user.id} data-testid={`user-row-${user.id}`}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 border border-border">
                          <AvatarFallback className="text-xs font-semibold bg-muted">
                            {displayInitials(user.displayName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-sm text-foreground truncate">
                              {user.displayName}
                            </span>
                            {isSelf && (
                              <Badge variant="outline" className="text-[10px] px-1 py-0 border-primary text-primary">
                                You
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge
                        variant={
                          user.role === "ADMIN"
                            ? "default"
                            : user.role === "MAINTENANCE_WORKER"
                            ? "secondary"
                            : "outline"
                        }
                        className="text-xs font-medium"
                      >
                        {user.role === "ADMIN" && <Shield className="mr-1 h-3 w-3" />}
                        {user.role === "MAINTENANCE_WORKER" && <Wrench className="mr-1 h-3 w-3" />}
                        {ROLE_DISPLAY_NAMES[user.role]}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      <Badge
                        variant={user.status === "ACTIVE" ? "outline" : "destructive"}
                        className={
                          user.status === "ACTIVE"
                            ? "text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/40 dark:border-emerald-800"
                            : ""
                        }
                      >
                        {user.status === "ACTIVE" ? "Active" : "Disabled"}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      {user.role === "CR" ? (
                        user.assignedClassroomCodes.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {user.assignedClassroomCodes.map((code) => (
                              <span
                                key={code}
                                className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground border border-border"
                              >
                                Room {code}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">No assigned room</span>
                        )
                      ) : user.role === "MAINTENANCE_WORKER" ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-foreground">
                            {user.activeTicketCount}
                          </span>
                          <span className="text-xs text-muted-foreground">active work orders</span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">System Administrator</span>
                      )}
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditModal(user)}
                          className="h-7.5 px-2.5 text-xs font-medium border-border/80 hover:bg-muted text-foreground gap-1.5"
                        >
                          <Pencil className="h-3 w-3 text-muted-foreground" />
                          <span>Edit</span>
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setResetTargetUser(user);
                            setNewPassword("");
                            setResetError(null);
                          }}
                          className="h-7.5 px-2.5 text-xs font-medium border-border/80 hover:bg-muted text-muted-foreground hover:text-foreground gap-1.5"
                          title="Reset Password"
                        >
                          <KeyRound className="h-3 w-3" />
                          <span className="hidden md:inline">Reset</span>
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setStatusTargetUser(user);
                            setStatusError(null);
                          }}
                          className={cn(
                            "h-7.5 px-2.5 text-xs font-medium gap-1.5",
                            user.status === "ACTIVE"
                              ? "border-destructive/30 text-destructive hover:bg-destructive/10 hover:border-destructive"
                              : "border-emerald-500/30 text-emerald-600 hover:bg-emerald-50 hover:border-emerald-500 dark:hover:bg-emerald-950/40 dark:text-emerald-400"
                          )}
                        >
                          {user.status === "ACTIVE" ? (
                            <>
                              <UserX className="h-3 w-3" />
                              <span>Deactivate</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3 w-3" />
                              <span>Activate</span>
                            </>
                          )}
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
              <ModalTitle>Create New Campus User</ModalTitle>
              <ModalDescription>
                Add a student Class Representative, maintenance worker, or administrator to ClassFix.
              </ModalDescription>
            </ModalHeader>

            {createError && (
              <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{createError}</span>
              </div>
            )}

            <div className="space-y-3">
              <Field id="create-display-name" label="Full Name">
                <Input
                  id="create-display-name"
                  placeholder="e.g. Jane Doe"
                  value={createForm.displayName}
                  onChange={(e) => setCreateForm({ ...createForm, displayName: e.target.value })}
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
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  required
                  maxLength={120}
                />
              </Field>

              <Field id="create-role" label="Account Role">
                <select
                  id="create-role"
                  value={createForm.role}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, role: e.target.value as AdminUserRole })
                  }
                  className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="CR">Class Representative (CR)</option>
                  <option value="MAINTENANCE_WORKER">Maintenance Worker</option>
                  <option value="ADMIN">Administrator</option>
                </select>
              </Field>

              <Field id="create-password" label="Initial Password (min 8 characters)">
                <Input
                  id="create-password"
                  type="password"
                  placeholder="••••••••"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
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

      {/* Edit User Modal */}
      <Modal open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <ModalContent size="md">
          {editingUser && (
            <form onSubmit={(e) => void handleEditUser(e)} className="space-y-4">
              <ModalHeader>
                <ModalTitle>Edit User: {editingUser.displayName}</ModalTitle>
                <ModalDescription>Update display name or account role.</ModalDescription>
              </ModalHeader>

              {editError && (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="space-y-3">
                <Field id="edit-display-name" label="Full Name">
                  <Input
                    id="edit-display-name"
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                    required
                    maxLength={120}
                  />
                </Field>

                <Field id="edit-role" label="Account Role">
                  <select
                    id="edit-role"
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as AdminUserRole)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    <option value="CR">Class Representative (CR)</option>
                    <option value="MAINTENANCE_WORKER">Maintenance Worker</option>
                    <option value="ADMIN">Administrator</option>
                  </select>
                </Field>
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
      <Modal open={!!resetTargetUser} onOpenChange={(open) => !open && setResetTargetUser(null)}>
        <ModalContent size="md">
          {resetTargetUser && (
            <form onSubmit={(e) => void handleResetPassword(e)} className="space-y-4">
              <ModalHeader>
                <ModalTitle>Reset Password</ModalTitle>
                <ModalDescription>
                  Set a new password for <span className="font-semibold text-foreground">{resetTargetUser.displayName}</span> ({resetTargetUser.email}).
                </ModalDescription>
              </ModalHeader>

              {resetError && (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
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
                <p className="text-xs text-muted-foreground">
                  The user will immediately be able to log in using this password. An audit log entry will be recorded.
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
        confirmLabel={statusTargetUser?.status === "ACTIVE" ? "Deactivate User" : "Activate User"}
        isConfirming={isTogglingStatus}
        onConfirm={() => handleConfirmToggleStatus()}
      />
    </div>
  );
}
