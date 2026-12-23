package in.ac.kiet.classfix.web.dto;

import java.util.List;

public record TicketResponse(
        String id,
        String classroomId,
        String classroomCode,
        String classroomLabel,
        String departmentName,
        String programName,
        String yearLabel,
        String sectionName,
        String category,
        String priority,
        String channel,
        String status,
        String description,
        String assetId,
        String assetIdentifier,
        String assetType,
        String assignedWorkerId,
        String assignedWorkerName,
        String createdAt,
        String updatedAt,
        List<TicketEventResponse> events,
        List<AttachmentResponse> attachments,
        AssignedWorkerResponse assignedWorker) {

    public TicketResponse(
            String id,
            String classroomId,
            String classroomCode,
            String classroomLabel,
            String category,
            String priority,
            String channel,
            String status,
            String description,
            String createdAt,
            String updatedAt,
            List<TicketEventResponse> events) {
        this(
                id,
                classroomId,
                classroomCode,
                classroomLabel,
                null,
                null,
                null,
                null,
                category,
                priority,
                channel,
                status,
                description,
                null,
                null,
                null,
                null,
                null,
                createdAt,
                updatedAt,
                events,
                List.of(),
                null);
    }
}
