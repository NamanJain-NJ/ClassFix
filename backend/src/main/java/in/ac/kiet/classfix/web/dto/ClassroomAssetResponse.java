package in.ac.kiet.classfix.web.dto;

import in.ac.kiet.classfix.domain.Asset;

public record ClassroomAssetResponse(
        String id,
        String classroomId,
        String classroomCode,
        String classroomLabel,
        String assetType,
        String identifier,
        String status,
        String createdAt
) {
    public static ClassroomAssetResponse fromAsset(Asset asset) {
        return new ClassroomAssetResponse(
                asset.getId().toString(), asset.getClassroom().getId().toString(),
                asset.getClassroom().getCode(), asset.getClassroom().getLabel(),
                asset.getAssetType(), asset.getIdentifier(), asset.getStatus().name(),
                asset.getCreatedAt() == null ? null : asset.getCreatedAt().toString());
    }
}

