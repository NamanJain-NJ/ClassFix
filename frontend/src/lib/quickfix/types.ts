export type QuickFixStatus =
  | "REQUESTED"
  | "ACCEPTED"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "DECLINED"
  | "ESCALATED";

export interface QuickFixEventRecord {
  id: number;
  fromStatus: QuickFixStatus | null;
  toStatus: QuickFixStatus;
  actorName: string;
  actorRole: string;
  note: string | null;
  createdAt: string;
}

export interface QuickFixRequestRecord {
  id: number;
  ticketId: string;
  ticketCategory: string;
  classroomCode: string;
  classroomLabel: string;
  issueDescription: string;
  priority: string;
  status: QuickFixStatus;
  requestedById: number;
  requestedByName: string;
  requestedAt: string;
  reviewedById: number | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  reviewReason: string | null;
  assignedWorkerId: number | null;
  assignedWorkerName: string | null;
  assignedAt: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
  verifiedById: number | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  verificationNote: string | null;
  events: QuickFixEventRecord[];
}

export interface ReviewQuickFixPayload {
  action: "ACCEPT" | "DECLINE" | "ESCALATE";
  reason?: string;
  workerId?: number;
}

export interface ResolveQuickFixPayload {
  note: string;
}

export interface VerifyQuickFixPayload {
  confirmed: boolean;
  note?: string;
}

export const QUICKFIX_STATUS_CONFIG: Record<
  QuickFixStatus,
  { label: string; tone: "neutral" | "info" | "warning" | "success" | "danger" }
> = {
  REQUESTED: { label: "Requested", tone: "warning" },
  ACCEPTED: { label: "Accepted", tone: "info" },
  IN_PROGRESS: { label: "In Progress", tone: "info" },
  RESOLVED: { label: "Resolved", tone: "success" },
  DECLINED: { label: "Declined", tone: "danger" },
  ESCALATED: { label: "Escalated", tone: "danger" },
};

