package in.ac.kiet.classfix.web.dto;

import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.WorkerAvailability;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateUserRequest(
        @NotBlank @Email String email,
        @NotBlank @Size(min = 2, max = 120) String displayName,
        @NotNull UserRole role,
        @NotBlank @Size(min = 8, max = 128) String password,
        @Size(max = 100) String profession,
        @Size(max = 64) String employeeId,
        @Size(max = 40) String contactNumber,
        @Size(max = 120) String maintenanceUnit,
        WorkerAvailability workerAvailability,
        Boolean maintenanceCoordinator
) {}

