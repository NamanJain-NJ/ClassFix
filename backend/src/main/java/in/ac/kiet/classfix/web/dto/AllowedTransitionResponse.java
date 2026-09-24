package in.ac.kiet.classfix.web.dto;

public record AllowedTransitionResponse(
        String targetStatus,
        String label,
        boolean requiresNote,
        String notePrompt,
        String tone) {}

