package in.ac.kiet.classfix.web.dto;

public record SectionAssignmentResponse(
        String id,
        String sectionId,
        String programCode,
        String yearLabel,
        String sectionName,
        String effectiveFrom,
        String effectiveTo) {}
