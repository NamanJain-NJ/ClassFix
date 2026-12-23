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
  profession?: string | null;
  maintenanceCoordinator?: boolean;
  assignedTickets: TicketRecord[];
  quickFixTickets: TicketRecord[];
  onHoldTickets: TicketRecord[];
  recentHistory: TicketRecord[];
  availableToClaim: TicketRecord[];
};

