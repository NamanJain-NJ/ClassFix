package in.ac.kiet.classfix.web.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;

public record CreateClassroomRequest(
        @NotBlank @Size(max = 32) String code,
        @NotBlank @Size(max = 160) String label,
        @Size(max = 120) String building,
        @Size(max = 32) String floor,
        Boolean active,
        @Positive Long sectionId,
        @Valid NewSection newSection,
        @Valid NewCr newCr,
        @Size(max = 2) List<@NotNull @Valid NewCr> newCrs) {

    public record NewSection(
            @Positive Long programId,
            @Valid NewProgram newProgram,
            @NotBlank @Size(max = 64) String yearLabel,
            @NotBlank @Size(max = 32) String name) {}

    public record NewProgram(
            @NotNull @Positive Long departmentId,
            @NotBlank @Size(max = 32) String code,
            @NotBlank @Size(max = 160) String name) {}

    public record NewCr(
            @NotBlank @Size(min = 2, max = 120) String displayName,
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(min = 8, max = 128) String password) {}
}
