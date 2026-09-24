package in.ac.kiet.classfix.web.dto;

import java.util.List;

public record AdminOverviewResponse(
        long totalUsers,
        long crUsers,
        long workerUsers,
        long adminUsers,
        long activeUsers,
        long disabledUsers,
        long totalClassrooms,
        long activeClassrooms,
        long totalAssets,
        long activeAssets,
        long retiredAssets,
        long totalTickets,
        long openTickets,
        long inProgressTickets,
        long onHoldTickets,
        long resolvedTickets,
        long closedTickets,
        long quickFixTickets,
        List<AuditLogResponse> recentAudits,
        List<TicketResponse> recentTickets
) {}

