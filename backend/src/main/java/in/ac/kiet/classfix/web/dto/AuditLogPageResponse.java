package in.ac.kiet.classfix.web.dto;

import java.util.List;

public record AuditLogPageResponse(
        List<AuditLogResponse> content,
        long totalElements,
        int totalPages,
        int number,
        int size
) {}
