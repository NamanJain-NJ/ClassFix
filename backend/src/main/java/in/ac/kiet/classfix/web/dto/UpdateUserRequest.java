package in.ac.kiet.classfix.web.dto;

import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.WorkerAvailability;
import jakarta.validation.constraints.Size;

public record UpdateUserRequest(
        String displayName,
        UserRole role,
        @Size(max = 100) String profession,
        @Size(max = 64) String employeeId,
        @Size(max = 40) String contactNumber,
        @Size(max = 120) String maintenanceUnit,
        WorkerAvailability workerAvailability,
        Boolean maintenanceCoordinator
) {}

