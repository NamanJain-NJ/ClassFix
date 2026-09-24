export const TICKET_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "ASSIGNED",
  "IN_PROGRESS",
  "AWAITING_PARTS",
  "RESOLVED",
  "VERIFICATION_PENDING",
  "CLOSED",
  "REOPENED",
  "REJECTED",
  "ESCALATED",
  "OPEN",
  "VERIFIED",
  "REJECTED_RESOLUTION",
  "CANCELLED",
] as const;

export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under Review",
  APPROVED: "Approved",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In progress",
  AWAITING_PARTS: "Awaiting Parts",
  RESOLVED: "Resolved",
  VERIFICATION_PENDING: "Verification Pending",
  CLOSED: "Closed",
  REOPENED: "Reopened",
  REJECTED: "Rejected",
  ESCALATED: "Escalated",
  OPEN: "Open",
  VERIFIED: "Verified",
  REJECTED_RESOLUTION: "Sent Back",
  CANCELLED: "Cancelled",
};

export function isTicketStatus(value: string): value is TicketStatus {
  return (TICKET_STATUSES as readonly string[]).includes(value);
}
