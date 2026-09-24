package in.ac.kiet.classfix.web.dto;

import in.ac.kiet.classfix.domain.UserRole;

public record UpdateUserRequest(
        String displayName,
        UserRole role
) {}

