package in.ac.kiet.classfix.web.dto;

import in.ac.kiet.classfix.domain.UserStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateUserStatusRequest(@NotNull UserStatus status) {}
