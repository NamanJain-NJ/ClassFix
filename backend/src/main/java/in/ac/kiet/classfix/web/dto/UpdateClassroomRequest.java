package in.ac.kiet.classfix.web.dto;

import jakarta.validation.constraints.Size;

public record UpdateClassroomRequest(
        @Size(max = 160) String label,
        @Size(max = 120) String building,
        @Size(max = 32) String floor,
        Boolean active) {}
