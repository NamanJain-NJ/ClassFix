package in.ac.kiet.classfix.web.dto;

import jakarta.validation.constraints.Size;

public record VerifyQuickFixRequest(
        boolean confirmed,
        @Size(max = 1000) String note) {}

