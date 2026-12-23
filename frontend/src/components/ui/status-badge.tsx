import { cva, type VariantProps } from "class-variance-authority";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { TICKET_STATUS_LABELS, type TicketStatus } from "@/lib/tickets/status";

const statusBadgeVariants = cva("gap-1.5 rounded-full border-transparent px-2.5 font-semibold", {
  variants: {
    status: {
      SUBMITTED: "bg-status-open text-status-open-foreground",
      UNDER_REVIEW: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
      APPROVED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
      ASSIGNED: "bg-status-assigned text-status-assigned-foreground",
      IN_PROGRESS: "bg-status-in-progress text-status-in-progress-foreground",
      AWAITING_PARTS: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
      RESOLVED: "bg-status-resolved text-status-resolved-foreground",
      VERIFICATION_PENDING: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-300",
      CLOSED: "bg-status-closed text-status-closed-foreground",
      REOPENED: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
      REJECTED: "bg-status-rejected text-status-rejected-foreground",
      ESCALATED: "bg-purple-500/15 text-purple-700 dark:bg-amber-500/20 dark:text-amber-200",
      OPEN: "bg-status-open text-status-open-foreground",
      VERIFIED: "bg-status-verified text-status-verified-foreground",
      REJECTED_RESOLUTION: "bg-status-rejected text-status-rejected-foreground",
      CANCELLED: "bg-status-cancelled text-status-cancelled-foreground",
    },
  },
});

export type StatusBadgeProps = {
  status: TicketStatus;
  className?: string;
} & VariantProps<typeof statusBadgeVariants>;

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <Badge className={cn(statusBadgeVariants({ status }), className)} aria-label={`Status: ${TICKET_STATUS_LABELS[status]}`}>
      <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      {TICKET_STATUS_LABELS[status]}
    </Badge>
  );
}
