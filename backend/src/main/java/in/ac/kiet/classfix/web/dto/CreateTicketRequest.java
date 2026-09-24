package in.ac.kiet.classfix.web.dto;

import in.ac.kiet.classfix.domain.TicketChannel;
import in.ac.kiet.classfix.domain.TicketPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateTicketRequest(
        @NotBlank String classroomId,
        @NotBlank @Size(max = 64) String category,
        @NotNull TicketPriority priority,
        @NotBlank @Size(max = 4000) String description,
        TicketChannel channel,
        String assetId) {

    public CreateTicketRequest(
            String classroomId,
            String category,
            TicketPriority priority,
            String description,
            TicketChannel channel) {
        this(classroomId, category, priority, description, channel, null);
    }
}
