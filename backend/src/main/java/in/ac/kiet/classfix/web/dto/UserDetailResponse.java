package in.ac.kiet.classfix.web.dto;

import java.util.List;

public record UserDetailResponse(
        String id,
        String displayName,
        String email,
        String role,
        String status,
        List<String> assignedClassroomCodes,
        long activeTicketCount,
        String createdAt,
        String profession,
        String employeeId,
        String contactNumber,
        String maintenanceUnit,
        String workerAvailability,
        boolean maintenanceCoordinator
) {}

