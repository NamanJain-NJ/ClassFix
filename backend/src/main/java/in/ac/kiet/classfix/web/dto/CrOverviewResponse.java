package in.ac.kiet.classfix.web.dto;

import java.util.List;

public record CrOverviewResponse(
        List<ClassroomSummaryResponse> classrooms,
        TicketSummaryCounts summary,
        List<MaintenanceUpdateResponse> recentUpdates) {}
