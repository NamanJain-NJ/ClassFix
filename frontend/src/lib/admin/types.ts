import type { TicketRecord } from "@/lib/tickets/types";

import type { WorkerAvailability } from "@/lib/worker/professions";

export type WorkerProfile = {
  maintenanceCoordinator?: boolean;
  profession?: string | null;
  employeeId?: string | null;
  contactNumber?: string | null;
  maintenanceUnit?: string | null;
  workerAvailability?: WorkerAvailability | null;
};

export type AdminUserRole = "CR" | "MAINTENANCE_WORKER" | "ADMIN";
export type AdminUserStatus = "ACTIVE" | "DISABLED";

export type UserDetailRecord = WorkerProfile & {
  id: string;
  displayName: string;
  email: string;
  role: AdminUserRole;
  status: AdminUserStatus;
  assignedClassroomCodes: string[];
  activeTicketCount: number;
  createdAt: string;
};

export type AuditLogRecord = {
  id: number;
  actorId: number | null;
  actorName: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string;
  ipAddress: string | null;
  createdAt: string;
};

export type AuditLogPage = {
  content: AuditLogRecord[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
};

export type ClassroomAssetRecord = {
  id: number;
  classroomId: number;
  classroomCode: string;
  classroomLabel: string;
  assetType: string;
  identifier: string;
  status: "ACTIVE" | "RETIRED";
  createdAt: string;
};

export type AdminOverviewData = {
  totalUsers: number;
  crUsers?: number;
  workerUsers?: number;
  adminUsers?: number;
  activeUsers: number;
  disabledUsers: number;
  totalClassrooms: number;
  activeClassrooms?: number;
  totalAssets?: number;
  activeAssets?: number;
  retiredAssets?: number;
  totalActiveAssets?: number;
  totalRetiredAssets?: number;
  totalTickets?: number;
  openTickets?: number;
  inProgressTickets?: number;
  onHoldTickets?: number;
  resolvedTickets?: number;
  closedTickets?: number;
  quickFixTickets?: number;
  ticketsByStatus?: Record<string, number>;
  recentAudits?: AuditLogRecord[];
  recentTickets?: TicketRecord[];
};

export type CreateUserPayload = WorkerProfile & {
  email: string;
  displayName: string;
  role: AdminUserRole;
  password: string;
};

export type UpdateUserPayload = WorkerProfile & {
  displayName?: string;
  role?: AdminUserRole;
};

