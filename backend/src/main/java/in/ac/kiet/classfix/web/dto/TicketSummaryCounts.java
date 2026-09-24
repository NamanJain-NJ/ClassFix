package in.ac.kiet.classfix.web.dto;

public record TicketSummaryCounts(
        long open, long inProgress, long resolved, long verificationPending, long reopened) {}
