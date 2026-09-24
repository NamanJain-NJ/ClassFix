package in.ac.kiet.classfix.web.dto;

import in.ac.kiet.classfix.domain.QuickFixStatus;
import java.time.Instant;
import java.util.List;

public record QuickFixRequestResponse(
        String id,
        String ticketId,
        String ticketDescription,
        String classroomCode,
        String classroomLabel,
        String category,
        String priority,
        String ticketStatus,
        QuickFixStatus status,
        String requestedById,
        String requestedByName,
        Instant requestedAt,
        String reviewedById,
        String reviewedByName,
        Instant reviewedAt,
        String reviewReason,
        String assignedWorkerId,
        String assignedWorkerName,
        Instant assignedAt,
        Instant resolvedAt,
        String resolutionNote,
        String verifiedById,
        String verifiedByName,
        Instant verifiedAt,
        String verificationNote,
        List<QuickFixEventResponse> events) {}

