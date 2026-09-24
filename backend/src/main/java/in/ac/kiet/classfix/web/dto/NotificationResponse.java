package in.ac.kiet.classfix.web.dto;

import java.time.Instant;

public record NotificationResponse(
        Long id,
        String type,
        String title,
        String message,
        String ticketId,
        String ticketCategory,
        String classroomCode,
        boolean read,
        Instant readAt,
        Instant createdAt
) {}

