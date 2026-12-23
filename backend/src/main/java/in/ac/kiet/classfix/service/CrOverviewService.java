package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.domain.TicketEvent;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.repository.TicketEventRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.web.dto.AssignedWorkerResponse;
import in.ac.kiet.classfix.web.dto.ClassroomSummaryResponse;
import in.ac.kiet.classfix.web.dto.CrOverviewResponse;
import in.ac.kiet.classfix.web.dto.MaintenanceUpdateResponse;
import in.ac.kiet.classfix.web.dto.TicketSummaryCounts;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CrOverviewService {

    private static final int RECENT_UPDATE_LIMIT = 8;

    private final ClassroomQueryService classroomQueryService;
    private final TicketRepository ticketRepository;
    private final TicketEventRepository ticketEventRepository;
    private final TicketLifecycleService ticketLifecycleService;

    public CrOverviewService(
            ClassroomQueryService classroomQueryService,
            TicketRepository ticketRepository,
            TicketEventRepository ticketEventRepository,
            TicketLifecycleService ticketLifecycleService) {
        this.classroomQueryService = classroomQueryService;
        this.ticketRepository = ticketRepository;
        this.ticketEventRepository = ticketEventRepository;
        this.ticketLifecycleService = ticketLifecycleService;
    }

    @PreAuthorize("hasRole('CR')")
    @Transactional(readOnly = true)
    public CrOverviewResponse overview(ClassFixUserPrincipal principal) {
        List<ClassroomSummaryResponse> classrooms = classroomQueryService.listVisible(principal);
        return new CrOverviewResponse(classrooms, summarize(principal.getId()), recentUpdates(principal.getId()));
    }

    private TicketSummaryCounts summarize(Long reporterId) {
        long open = 0;
        long inProgress = 0;
        long resolved = 0;
        long verificationPending = 0;
        long reopened = 0;
        for (Object[] row : ticketRepository.countByReporterIdGroupedByStatus(reporterId)) {
            TicketStatus status = (TicketStatus) row[0];
            long count = ((Number) row[1]).longValue();
            switch (status) {
                case SUBMITTED, OPEN, UNDER_REVIEW, APPROVED -> open += count;
                case ASSIGNED, IN_PROGRESS, AWAITING_PARTS, ESCALATED -> inProgress += count;
                case RESOLVED, VERIFICATION_PENDING -> verificationPending += count;
                case VERIFIED, CLOSED -> resolved += count;
                case REOPENED, REJECTED_RESOLUTION -> reopened += count;
                default -> {
                    // CANCELLED and REJECTED tickets are omitted from active CR summary buckets.
                }
            }
        }
        return new TicketSummaryCounts(open, inProgress, resolved, verificationPending, reopened);
    }

    private List<MaintenanceUpdateResponse> recentUpdates(Long reporterId) {
        Map<Long, Optional<AssignedWorkerResponse>> workers = new HashMap<>();
        return ticketEventRepository.findRecentForReporter(reporterId).stream()
                .limit(RECENT_UPDATE_LIMIT)
                .map(event -> toUpdate(event, workers.computeIfAbsent(event.getTicket().getId(),
                        ticketLifecycleService::assignedWorkerSummary).orElse(null)))
                .toList();
    }

    private static MaintenanceUpdateResponse toUpdate(TicketEvent event, AssignedWorkerResponse worker) {
        String classroomCode = event.getTicket().getClassroom().getCode();
        String createdAt = event.getCreatedAt() == null ? null : event.getCreatedAt().toString();
        return new MaintenanceUpdateResponse(
                String.valueOf(event.getTicket().getId()), classroomCode, describe(event, classroomCode), createdAt, worker);
    }

    private static String describe(TicketEvent event, String classroomCode) {
        return switch (event.getToStatus()) {
            case SUBMITTED, OPEN -> "A report was submitted for " + classroomCode + ".";
            case UNDER_REVIEW -> "The report for " + classroomCode + " is under administrative review.";
            case APPROVED -> "The report for " + classroomCode + " was approved for maintenance.";
            case ASSIGNED -> "A technician was assigned to " + classroomCode + ".";
            case IN_PROGRESS -> "Work started in " + classroomCode + ".";
            case AWAITING_PARTS -> "Maintenance for " + classroomCode + " is on hold awaiting parts.";
            case RESOLVED -> "Work was marked done in " + classroomCode + ". Please check it.";
            case VERIFICATION_PENDING -> "Work is pending verification in " + classroomCode + ". Please check it.";
            case REOPENED, REJECTED_RESOLUTION -> "A fix for " + classroomCode + " was sent back.";
            case VERIFIED -> "A fix for " + classroomCode + " was confirmed.";
            case CLOSED -> "The report for " + classroomCode + " was closed.";
            case REJECTED -> "The report for " + classroomCode + " was rejected.";
            case ESCALATED -> "The issue in " + classroomCode + " was escalated.";
            case CANCELLED -> "The report for " + classroomCode + " was cancelled.";
        };
    }
}
