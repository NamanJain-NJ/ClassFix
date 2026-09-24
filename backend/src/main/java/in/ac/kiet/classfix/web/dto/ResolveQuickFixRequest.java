package in.ac.kiet.classfix.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResolveQuickFixRequest(
        @NotBlank @Size(max = 2000) String note) {}

