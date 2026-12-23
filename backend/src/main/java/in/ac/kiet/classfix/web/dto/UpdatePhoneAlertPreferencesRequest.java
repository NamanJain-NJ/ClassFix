package in.ac.kiet.classfix.web.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdatePhoneAlertPreferencesRequest(@Size(max = 20) String number, @NotNull Boolean optIn) {}
