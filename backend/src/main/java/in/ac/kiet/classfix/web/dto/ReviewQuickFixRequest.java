package in.ac.kiet.classfix.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ReviewQuickFixRequest(
        @NotBlank String action, // ACCEPT, DECLINE, ESCALATE
        @Size(max = 1000) String reason,
        String workerId) {}

