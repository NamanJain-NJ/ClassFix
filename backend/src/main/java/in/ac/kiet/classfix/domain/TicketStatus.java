package in.ac.kiet.classfix.domain;

public enum TicketStatus {
    SUBMITTED,
    UNDER_REVIEW,
    APPROVED,
    ASSIGNED,
    IN_PROGRESS,
    AWAITING_PARTS,
    RESOLVED,
    VERIFICATION_PENDING,
    CLOSED,
    REOPENED,
    REJECTED,
    ESCALATED,

    // Legacy compatibility statuses
    OPEN,
    VERIFIED,
    REJECTED_RESOLUTION,
    CANCELLED
}
