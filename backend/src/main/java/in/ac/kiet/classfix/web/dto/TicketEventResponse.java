package in.ac.kiet.classfix.web.dto;

public record TicketEventResponse(
        String id,
        String fromStatus,
        String toStatus,
        String actorName,
        String actorRole,
        String note,
        String createdAt) {

    public TicketEventResponse(
            String id, String fromStatus, String toStatus, String actorName, String note, String createdAt) {
        this(id, fromStatus, toStatus, actorName, null, note, createdAt);
    }
}
