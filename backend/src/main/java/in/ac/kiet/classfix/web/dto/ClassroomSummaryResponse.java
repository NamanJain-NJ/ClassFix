package in.ac.kiet.classfix.web.dto;

public record ClassroomSummaryResponse(
        String id,
        String code,
        String label,
        String building,
        String floor,
        boolean active,
        String departmentName,
        String programName,
        String yearLabel,
        String sectionName) {}
