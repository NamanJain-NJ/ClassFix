export type ClassroomSummary = {
  id: string;
  code: string;
  label: string;
  building: string | null;
  floor: string | null;
  active: boolean;
  departmentName: string | null;
  programName: string | null;
  yearLabel: string | null;
  sectionName: string | null;
};

export type AssetOption = {
  id: string;
  assetType: string;
  identifier: string;
  status: string;
};

export type TicketSummaryCounts = {
  open: number;
  inProgress: number;
  resolved: number;
  verificationPending: number;
  reopened: number;
};

export type AssignedWorker = {
  id: string;
  name: string;
  profession: string | null;
  assignedAt: string | null;
};

export type MaintenanceUpdate = {
  ticketId: string;
  classroomCode: string;
  summary: string;
  assignedWorker?: AssignedWorker | null;
  createdAt: string | null;
};

export type CrOverview = {
  classrooms: ClassroomSummary[];
  summary: TicketSummaryCounts;
  recentUpdates: MaintenanceUpdate[];
};

export type TicketEventItem = {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  actorName: string;
  actorRole?: string | null;
  note: string | null;
  createdAt: string | null;
};

export type TicketAttachmentItem = {
  id: string;
  originalFilename: string;
  contentType: string;
  byteSize: number;
  url: string;
};

export type AllowedTransition = {
  targetStatus: string;
  label: string;
  requiresNote: boolean;
  notePrompt: string | null;
  tone: "default" | "primary" | "warning" | "destructive";
};

export type TicketRecord = {
  id: string;
  classroomId: string;
  classroomCode: string;
  classroomLabel: string;
  departmentName?: string | null;
  programName?: string | null;
  yearLabel?: string | null;
  sectionName?: string | null;
  category: string;
  priority: string;
  channel: "STANDARD" | "QUICKFIX";
  status: string;
  description: string;
  assetId?: string | null;
  assetIdentifier?: string | null;
  assetType?: string | null;
  assignedWorkerId?: string | null;
  assignedWorkerName?: string | null;
  assignedWorker?: AssignedWorker | null;
  createdAt: string | null;
  updatedAt: string | null;
  events: TicketEventItem[];
  attachments?: TicketAttachmentItem[];
};

export type QuickFixCategory = {
  code: string;
  label: string;
};

export const REPORT_CATEGORIES: QuickFixCategory[] = [
  { code: "AC", label: "AC" },
  { code: "FAN", label: "Fan" },
  { code: "SMART_BOARD", label: "Smart Board" },
  { code: "PROJECTOR", label: "Projector" },
  { code: "TABLE_SWITCH", label: "Table Switch" },
  { code: "LIGHT", label: "Light" },
  { code: "FURNITURE", label: "Furniture" },
  { code: "ELECTRICAL", label: "Electrical" },
  { code: "NETWORK", label: "Network" },
  { code: "OTHER", label: "Other" },
];

export const SUMMARY_BUCKETS: { key: keyof TicketSummaryCounts; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "inProgress", label: "In progress" },
  { key: "resolved", label: "Resolved" },
  { key: "verificationPending", label: "Verification pending" },
  { key: "reopened", label: "Reopened" },
];
