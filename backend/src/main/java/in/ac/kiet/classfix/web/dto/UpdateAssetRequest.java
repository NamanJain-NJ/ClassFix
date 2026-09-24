package in.ac.kiet.classfix.web.dto;

import in.ac.kiet.classfix.domain.AssetStatus;
import jakarta.validation.constraints.Size;

public record UpdateAssetRequest(
        @Size(max = 64) String assetType, @Size(max = 80) String identifier, AssetStatus status) {}
