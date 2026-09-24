package in.ac.kiet.classfix.web.dto;

public record WorkerSummaryCounts(
        long assigned,
        long inProgress,
        long awaitingParts,
        long escalated,
        long resolved,
        long quickFixCount,
        long availableToClaim
) {}

