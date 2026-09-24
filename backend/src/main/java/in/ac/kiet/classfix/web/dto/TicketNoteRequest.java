package in.ac.kiet.classfix.web.dto;

import jakarta.validation.constraints.Size;

public record TicketNoteRequest(@Size(max = 4000) String note) {}
