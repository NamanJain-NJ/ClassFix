package in.ac.kiet.classfix.web.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record AssignSectionRequest(@NotNull Long sectionId, LocalDate effectiveFrom) {}
