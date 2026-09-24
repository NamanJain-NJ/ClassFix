package in.ac.kiet.classfix.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateAssetRequest(
        @NotBlank @Size(max = 64) String assetType, @NotBlank @Size(max = 80) String identifier) {}
