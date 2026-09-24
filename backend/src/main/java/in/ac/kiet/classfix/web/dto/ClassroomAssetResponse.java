package in.ac.kiet.classfix.web.dto;

public record ClassroomAssetResponse(
        String id,
        String classroomId,
        String classroomCode,
        String classroomLabel,
        String assetType,
        String identifier,
        String status,
        String createdAt
) {}

