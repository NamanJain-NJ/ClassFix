package in.ac.kiet.classfix.web.dto;

import java.util.List;

public record ClassroomDetailResponse(
        String id,
        String code,
        String label,
        String building,
        String floor,
        boolean active,
        ClassroomQrResponse qr,
        List<SectionAssignmentResponse> sectionAssignments,
        List<CrAssignmentResponse> classRepresentatives,
        List<AssetResponse> assets) {}
