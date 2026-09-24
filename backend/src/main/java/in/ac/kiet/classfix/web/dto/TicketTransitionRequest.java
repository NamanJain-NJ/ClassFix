package in.ac.kiet.classfix.web.dto;

import in.ac.kiet.classfix.domain.TicketStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record TicketTransitionRequest(
        @NotNull TicketStatus targetStatus,
        @Size(max = 4000) String note,
        String workerId) {

    public TicketTransitionRequest(TicketStatus targetStatus) {
        this(targetStatus, null, null);
    }

    public TicketTransitionRequest(TicketStatus targetStatus, String note) {
        this(targetStatus, note, null);
    }
}

