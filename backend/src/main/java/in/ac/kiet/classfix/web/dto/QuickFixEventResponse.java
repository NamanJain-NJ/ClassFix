package in.ac.kiet.classfix.web.dto;

import in.ac.kiet.classfix.domain.QuickFixStatus;
import java.time.Instant;

public record QuickFixEventResponse(
        Long id,
        QuickFixStatus fromStatus,
        QuickFixStatus toStatus,
        String actorName,
        String actorRole,
        String note,
        Instant createdAt) {}

