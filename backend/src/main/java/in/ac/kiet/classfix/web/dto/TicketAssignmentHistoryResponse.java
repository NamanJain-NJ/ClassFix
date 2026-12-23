package in.ac.kiet.classfix.web.dto;

import java.time.Instant;

public record TicketAssignmentHistoryResponse(
        String id,
        String workerName,
        String profession,
        String assignedBy,
        Instant assignedAt,
        Instant endedAt) {}
