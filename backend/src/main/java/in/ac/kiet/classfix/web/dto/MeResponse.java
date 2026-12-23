package in.ac.kiet.classfix.web.dto;

import java.util.List;

public record MeResponse(
        String id, String displayName, String email, String role, List<String> assignedClassroomIds,
        boolean maintenanceCoordinator, boolean maintenanceDispatchActive) {}
