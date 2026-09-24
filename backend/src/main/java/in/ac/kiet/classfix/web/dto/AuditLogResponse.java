package in.ac.kiet.classfix.web.dto;

public record AuditLogResponse(
        String id,
        String actorId,
        String actorName,
        String actorRole,
        String action,
        String entityType,
        String entityId,
        String ipAddress,
        String createdAt
) {}

