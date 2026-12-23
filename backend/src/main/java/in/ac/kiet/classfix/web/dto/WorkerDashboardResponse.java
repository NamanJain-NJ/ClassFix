package in.ac.kiet.classfix.web.dto;

import java.util.List;

public record WorkerDashboardResponse(
        WorkerSummaryCounts summary,
        List<TicketResponse> assignedTickets,
        List<TicketResponse> quickFixTickets,
        List<TicketResponse> onHoldTickets,
        List<TicketResponse> recentHistory,
        List<TicketResponse> availableToClaim,
        String profession,
        boolean maintenanceCoordinator
) {}

