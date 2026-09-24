package in.ac.kiet.classfix.web.dto;

import jakarta.validation.constraints.NotNull;

public record AssignCrRequest(@NotNull Long userId) {}
