package in.ac.kiet.classfix.web.dto;

import in.ac.kiet.classfix.domain.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateUserRequest(
        @NotBlank @Email String email,
        @NotBlank @Size(min = 2, max = 120) String displayName,
        @NotNull UserRole role,
        @NotBlank @Size(min = 8, max = 128) String password
) {}

