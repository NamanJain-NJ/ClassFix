package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.audit.AuditActions;
import in.ac.kiet.classfix.audit.AuditService;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketAssignment;
import in.ac.kiet.classfix.domain.TicketChannel;
import in.ac.kiet.classfix.web.dto.WorkerProfileResponse;
import in.ac.kiet.classfix.web.dto.UpdatePhoneAlertPreferencesRequest;
import in.ac.kiet.classfix.domain.TicketEvent;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.domain.WorkerAvailability;
import in.ac.kiet.classfix.web.dto.ClassroomAssetResponse;
import in.ac.kiet.classfix.web.dto.DispatchWorkerResponse;
import in.ac.kiet.classfix.repository.AssetRepository;
import in.ac.kiet.classfix.repository.TicketAssignmentRepository;
import in.ac.kiet.classfix.repository.TicketEventRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.web.dto.TicketResponse;
import in.ac.kiet.classfix.web.dto.WorkerDashboardResponse;
import in.ac.kiet.classfix.web.dto.WorkerSummaryCounts;
import java.time.Instant;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@PreAuthorize("hasRole('MAINTENANCE_WORKER')")
public class WorkerDashboardService {

    private final TicketRepository ticketRepository;
    private final AssetRepository assetRepository;
    private final TicketAssignmentRepository ticketAssignmentRepository;
    private final TicketEventRepository ticketEventRepository;
    private final UserRepository userRepository;
    private final TicketLifecycleService ticketLifecycleService;
    private final AuditService auditService;
    private final boolean whatsappDeliveryEnabled;
    private final boolean smsDeliveryEnabled;

    public WorkerDashboardService(
            TicketRepository ticketRepository,
            AssetRepository assetRepository,
            TicketAssignmentRepository ticketAssignmentRepository,
            TicketEventRepository ticketEventRepository,
            UserRepository userRepository,
            TicketLifecycleService ticketLifecycleService,
            AuditService auditService,
            @Value("${classfix.notifications.whatsapp.enabled:false}") boolean whatsappDeliveryEnabled,
            @Value("${classfix.notifications.sms.enabled:false}") boolean smsDeliveryEnabled) {
        this.ticketRepository = ticketRepository;
        this.assetRepository = assetRepository;
        this.ticketAssignmentRepository = ticketAssignmentRepository;
        this.ticketEventRepository = ticketEventRepository;
        this.userRepository = userRepository;
        this.ticketLifecycleService = ticketLifecycleService;
        this.auditService = auditService;
        this.whatsappDeliveryEnabled = whatsappDeliveryEnabled;
        this.smsDeliveryEnabled = smsDeliveryEnabled;
    }

    @Transactional(readOnly = true)
    public WorkerProfileResponse getProfile(ClassFixUserPrincipal principal) {
        return toProfile(requireTechnician(principal));
    }

    @Transactional
    public WorkerProfileResponse updateWhatsappPreferences(
            ClassFixUserPrincipal principal, UpdatePhoneAlertPreferencesRequest request) {
        User worker = requireTechnician(principal);
        String number = request.number() == null ? null : request.number().trim();
        if (Boolean.TRUE.equals(request.optIn()) && (number == null || !number.matches("\\+[1-9][0-9]{7,14}"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_whatsapp_number");
        }
        worker.setWhatsappPreferences(Boolean.TRUE.equals(request.optIn()) ? number : null,
                Boolean.TRUE.equals(request.optIn()));
        return toProfile(worker);
    }

    @Transactional
    public WorkerProfileResponse updateSmsPreferences(
            ClassFixUserPrincipal principal, UpdatePhoneAlertPreferencesRequest request) {
        User worker = requireTechnician(principal);
        String number = request.number() == null ? null : request.number().trim();
        if (Boolean.TRUE.equals(request.optIn()) && (number == null || !number.matches("\\+[1-9][0-9]{7,14}"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_sms_number");
        }
        worker.setSmsNumber(Boolean.TRUE.equals(request.optIn()) ? number : null);
        return toProfile(worker);
    }

    private User requireTechnician(ClassFixUserPrincipal principal) {
        User worker = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "unauthorized"));
        if (worker.isMaintenanceCoordinator()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
        return worker;
    }

    private WorkerProfileResponse toProfile(User worker) {
        return new WorkerProfileResponse(worker.getDisplayName(), worker.getEmail(), worker.getProfession(),
                worker.getEmployeeId(), worker.getMaintenanceUnit(), worker.getContactNumber(),
                worker.getWorkerAvailability() == null ? WorkerAvailability.AVAILABLE.name()
                        : worker.getWorkerAvailability().name(),
                worker.getWhatsappNumber(), worker.isWhatsappOptIn(), whatsappDeliveryEnabled, worker.getSmsNumber(), smsDeliveryEnabled);
    }

    @Transactional(readOnly = true)
    public WorkerDashboardResponse getDashboard(ClassFixUserPrincipal principal) {
        Long workerId = principal.getId();
        User worker = userRepository.findById(workerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "unauthorized"));

        List<Ticket> activeTickets = ticketRepository.findActiveByWorkerId(workerId);
        List<Ticket> onHoldTickets = ticketRepository.findOnHoldByWorkerId(workerId);
        List<Ticket> quickFixTickets = ticketRepository.findQuickFixForWorker(workerId);
        List<Ticket> claimableTickets = claimableTickets();
        List<Ticket> historyTickets = ticketRepository.findHistoryByWorkerId(workerId);

        long assignedCount = activeTickets.stream()
                .filter(t -> t.getStatus() == TicketStatus.ASSIGNED)
                .count();

        long inProgressCount = activeTickets.stream()
                .filter(t -> t.getStatus() == TicketStatus.IN_PROGRESS
                        || t.getStatus() == TicketStatus.REOPENED
                        || t.getStatus() == TicketStatus.REJECTED_RESOLUTION)
                .count();

        long awaitingPartsCount = onHoldTickets.stream()
                .filter(t -> t.getStatus() == TicketStatus.AWAITING_PARTS)
                .count();

        long escalatedCount = onHoldTickets.stream()
                .filter(t -> t.getStatus() == TicketStatus.ESCALATED)
                .count();

        long resolvedCount = historyTickets.stream()
                .filter(t -> t.getStatus() == TicketStatus.RESOLVED
                        || t.getStatus() == TicketStatus.VERIFICATION_PENDING
                        || t.getStatus() == TicketStatus.VERIFIED
                        || t.getStatus() == TicketStatus.CLOSED)
                .count();

        WorkerSummaryCounts summary = new WorkerSummaryCounts(
                assignedCount,
                inProgressCount,
                awaitingPartsCount,
                escalatedCount,
                resolvedCount,
                quickFixTickets.size(),
                claimableTickets.size());

        List<TicketResponse> assignedResponses = activeTickets.stream()
                .map(ticketLifecycleService::toResponse)
                .toList();
        List<TicketResponse> quickFixResponses = quickFixTickets.stream()
                .map(ticketLifecycleService::toResponse)
                .toList();
        List<TicketResponse> onHoldResponses = onHoldTickets.stream()
                .map(ticketLifecycleService::toResponse)
                .toList();
        List<TicketResponse> historyResponses = historyTickets.stream()
                .limit(20)
                .map(ticketLifecycleService::toResponse)
                .toList();
        List<TicketResponse> claimableResponses = claimableTickets.stream()
                .map(ticketLifecycleService::toResponse)
                .toList();

        return new WorkerDashboardResponse(
                summary,
                assignedResponses,
                quickFixResponses,
                onHoldResponses,
                historyResponses,
                claimableResponses,
                worker.getProfession(),
                worker.canDispatchMaintenance());
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> listQueue(ClassFixUserPrincipal principal, String queue) {
        Long workerId = principal.getId();
        List<Ticket> tickets = switch (queue == null ? "active" : queue.toLowerCase()) {
            case "active" -> ticketRepository.findActiveByWorkerId(workerId);
            case "quickfix" -> ticketRepository.findQuickFixForWorker(workerId);
            case "on_hold", "on-hold" -> ticketRepository.findOnHoldByWorkerId(workerId);
            case "available", "claimable" -> claimableTickets();
            case "history" -> ticketRepository.findHistoryByWorkerId(workerId);
            case "all" -> ticketRepository.findAllActiveAssignedByWorkerId(workerId);
            default -> ticketRepository.findActiveByWorkerId(workerId);
        };
        return tickets.stream().map(ticketLifecycleService::toResponse).toList();
    }

    private List<Ticket> claimableTickets() {
        if (ticketLifecycleService.hasActiveCoordinators()) {
            return List.of();
        }
        return ticketRepository.findClaimableTickets();
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> dispatchQueue(ClassFixUserPrincipal principal) {
        requireCoordinator(principal);
        return ticketRepository.findForDispatch(TicketLifecycleService.DISPATCH_INCOMING).stream()
                .map(ticketLifecycleService::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DispatchWorkerResponse> dispatchCandidates(ClassFixUserPrincipal principal) {
        requireCoordinator(principal);
        return workerDirectory().stream()
                .filter(worker -> !WorkerAvailability.UNAVAILABLE.name().equals(worker.workerAvailability()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DispatchWorkerResponse> workerDirectory() {
        return userRepository.findByRoleAndStatus(UserRole.MAINTENANCE_WORKER, UserStatus.ACTIVE).stream()
                .filter(worker -> !worker.isMaintenanceCoordinator())
                .map(worker -> new DispatchWorkerResponse(worker.getId().toString(), worker.getDisplayName(),
                        worker.getProfession(), worker.getWorkerAvailability() == null
                        ? WorkerAvailability.AVAILABLE.name() : worker.getWorkerAvailability().name()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ClassroomAssetResponse> listAssets() {
        return assetRepository.findAllWithClassroom().stream().map(ClassroomAssetResponse::fromAsset).toList();
    }

    private void requireCoordinator(ClassFixUserPrincipal principal) {
        if (!userRepository.findById(principal.getId()).map(User::canDispatchMaintenance).orElse(false)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
    }

    @Transactional
    public TicketResponse claimTicket(ClassFixUserPrincipal principal, Long ticketId, String ipAddress) {
        User worker = userRepository
                .findById(principal.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "unauthorized"));

        if (worker.isMaintenanceCoordinator()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }

        Ticket ticket = ticketRepository
                .findForUpdate(ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "ticket_not_found"));

        if (ticketAssignmentRepository.findByTicket_IdAndEndedAtIsNull(ticket.getId()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "already_assigned");
        }

        boolean isClaimable = (ticket.getStatus() == TicketStatus.APPROVED)
                || (ticket.getStatus() == TicketStatus.SUBMITTED && ticket.getChannel() == TicketChannel.QUICKFIX);
        if (!isClaimable || ticketLifecycleService.hasActiveCoordinators()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "ticket_not_claimable");
        }

        TicketStatus fromStatus = ticket.getStatus();
        ticket.setStatus(TicketStatus.ASSIGNED);
        ticketRepository.save(ticket);

        TicketAssignment assignment = new TicketAssignment();
        assignment.setTicket(ticket);
        assignment.setWorker(worker);
        assignment.setAssignedBy(worker);
        assignment.setAssignedAt(Instant.now());
        ticketAssignmentRepository.save(assignment);

        TicketEvent event = new TicketEvent();
        event.setTicket(ticket);
        event.setActor(worker);
        event.setFromStatus(fromStatus);
        event.setToStatus(TicketStatus.ASSIGNED);
        event.setNote("Ticket claimed by worker " + worker.getDisplayName());
        ticketEventRepository.save(event);

        auditService.record(
                worker.getId(), AuditActions.TICKET_ASSIGNED, "TICKET", String.valueOf(ticket.getId()), ipAddress);

        return ticketLifecycleService.toResponse(ticket);
    }
}

