package in.ac.kiet.classfix.web.dto;

public record WorkerProfileResponse(
        String displayName, String email, String profession, String employeeId, String maintenanceUnit,
        String contactNumber, String availability, String whatsappNumber, boolean whatsappOptIn, boolean whatsappDeliveryEnabled,
        String smsNumber, boolean smsDeliveryEnabled) {}
