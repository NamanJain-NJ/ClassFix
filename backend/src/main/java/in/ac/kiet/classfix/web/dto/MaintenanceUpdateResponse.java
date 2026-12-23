package in.ac.kiet.classfix.web.dto;

public record MaintenanceUpdateResponse(
        String ticketId, String classroomCode, String summary, String createdAt, AssignedWorkerResponse assignedWorker) {}
