import type { TicketRecord } from "@/lib/tickets/types";

export type WorkerSummaryCounts = {
  assigned: number;
  inProgress: number;
  awaitingParts: number;
  escalated: number;
  resolved: number;
  quickFixCount: number;
  availableToClaim: number;
};

export type WorkerDashboardData = {
  summary: WorkerSummaryCounts;
  assignedTickets: TicketRecord[];
  quickFixTickets: TicketRecord[];
  onHoldTickets: TicketRecord[];
  recentHistory: TicketRecord[];
  availableToClaim: TicketRecord[];
};

export type WorkerQueueType = "active" | "quickfix" | "on_hold" | "available" | "history";

