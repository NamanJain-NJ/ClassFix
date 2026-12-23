package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.audit.AuditActions;
import in.ac.kiet.classfix.audit.AuditService;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.QuickFixCategory;
import in.ac.kiet.classfix.domain.QuickFixEvent;
import in.ac.kiet.classfix.domain.QuickFixRequest;
import in.ac.kiet.classfix.domain.QuickFixStatus;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketAssignment;
import in.ac.kiet.classfix.domain.TicketChannel;
import in.ac.kiet.classfix.domain.TicketEvent;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.domain.WorkerAvailability;
import in.ac.kiet.classfix.repository.QuickFixCategoryRepository;
import in.ac.kiet.classfix.repository.QuickFixEventRepository;
import in.ac.kiet.classfix.repository.QuickFixRequestRepository;
import in.ac.kiet.classfix.repository.TicketAssignmentRepository;
import in.ac.kiet.classfix.repository.TicketEventRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.web.dto.QuickFixEventResponse;
import in.ac.kiet.classfix.web.dto.QuickFixRequestResponse;
import in.ac.kiet.classfix.web.dto.ResolveQuickFixRequest;
import in.ac.kiet.classfix.web.dto.ReviewQuickFixRequest;
import in.ac.kiet.classfix.web.dto.VerifyQuickFixRequest;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class QuickFixService {

    private final QuickFixRequestRepository quickFixRequestRepository;
    private final QuickFixEventRepository quickFixEventRepository;
    private final QuickFixCategoryRepository quickFixCategoryRepository;
    private final TicketRepository ticketRepository;
    private final TicketEventRepository ticketEventRepository;
    private final TicketAssignmentRepository ticketAssignmentRepository;
    private final UserRepository userRepository;
    private final ClassroomAuthorizationService classroomAuthorizationService;
    private final NotificationService notificationService;
    private final AuditService auditService;

    public QuickFixService(
            QuickFixRequestRepository quickFixRequestRepository,
            QuickFixEventRepository quickFixEventRepository,
            QuickFixCategoryRepository quickFixCategoryRepository,
            TicketRepository ticketRepository,
            TicketEventRepository ticketEventRepository,
            TicketAssignmentRepository ticketAssignmentRepository,
            UserRepository userRepository,
            ClassroomAuthorizationService classroomAuthorizationService,
            NotificationService notificationService,
            AuditService auditService) {
        this.quickFixRequestRepository = quickFixRequestRepository;
        this.quickFixEventRepository = quickFixEventRepository;
        this.quickFixCategoryRepository = quickFixCategoryRepository;
        this.ticketRepository = ticketRepository;
        this.ticketEventRepository = ticketEventRepository;
        this.ticketAssignmentRepository = ticketAssignmentRepository;
        this.userRepository = userRepository;
        this.classroomAuthorizationService = classroomAuthorizationService;
        this.notificationService = notificationService;
        this.auditService = auditService;
    }

    @Transactional
    public QuickFixRequest createRequestForTicket(Ticket ticket, User reporter) {
        QuickFixRequest request = new QuickFixRequest();
        request.setTicket(ticket);
        request.setStatus(QuickFixStatus.REQUESTED);
        request.setRequestedBy(reporter);
        request.setRequestedAt(Instant.now());
        quickFixRequestRepository.save(request);

        recordQuickFixEvent(request, null, QuickFixStatus.REQUESTED, reporter, "QuickFix requested on ticket creation");
        notificationService.notifyQuickFixRequested(ticket, reporter);
        auditService.record(reporter.getId(), AuditActions.QUICKFIX_REQUESTED, "ticket", String.valueOf(ticket.getId()), null);

        return request;
    }

    @Transactional
    public QuickFixRequestResponse requestQuickFixOnExistingTicket(
            ClassFixUserPrincipal principal, Long ticketId, String ipAddress) {
        Ticket ticket = ticketRepository.findByIdWithClassroom(ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "ticket_not_found"));

        User actor = requireUser(principal.getId());

        // Authorization check
        if (principal.getRole() == UserRole.CR) {
            boolean isReporter = ticket.getReporter().getId().equals(principal.getId());
            if (!isReporter) {
                classroomAuthorizationService.requireActiveAssignedCr(principal.getId(), ticket.getClassroom());
            }
        } else {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }

        // Eligibility check
        if (ticket.getStatus() == TicketStatus.RESOLVED
                || ticket.getStatus() == TicketStatus.VERIFICATION_PENDING
                || ticket.getStatus() == TicketStatus.VERIFIED
                || ticket.getStatus() == TicketStatus.CLOSED
                || ticket.getStatus() == TicketStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "ticket_not_eligible_for_quickfix");
        }

        // Check category eligibility
        String catCode = ticket.getCategory();
        boolean eligibleCategory = quickFixCategoryRepository.findByCodeAndActiveTrue(catCode.toUpperCase())
                .or(() -> quickFixCategoryRepository.findByCodeAndActiveTrue(catCode))
                .isPresent();
        if (!eligibleCategory) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "category_not_eligible_for_quickfix");
        }

        // Check if there is already an active QuickFix request
        if (quickFixRequestRepository.existsByTicket_IdAndStatusIn(
                ticket.getId(), EnumSet.of(QuickFixStatus.REQUESTED, QuickFixStatus.ACCEPTED, QuickFixStatus.IN_PROGRESS))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "quickfix_already_active");
        }

        // Apply fast-track channel
        ticket.setChannel(TicketChannel.QUICKFIX);
        ticketRepository.save(ticket);

        QuickFixRequest request = new QuickFixRequest();
        request.setTicket(ticket);
        request.setStatus(QuickFixStatus.REQUESTED);
        request.setRequestedBy(actor);
        request.setRequestedAt(Instant.now());
        quickFixRequestRepository.save(request);

        recordQuickFixEvent(request, null, QuickFixStatus.REQUESTED, actor, "QuickFix requested on existing ticket");

        // Record ticket event
        TicketEvent ticketEvent = new TicketEvent();
        ticketEvent.setTicket(ticket);
        ticketEvent.setFromStatus(ticket.getStatus());
        ticketEvent.setToStatus(ticket.getStatus());
        ticketEvent.setActor(actor);
        ticketEvent.setNote("QuickFix accelerated channel requested");
        ticketEventRepository.save(ticketEvent);

        notificationService.notifyQuickFixRequested(ticket, actor);
        auditService.record(actor.getId(), AuditActions.QUICKFIX_REQUESTED, "ticket", String.valueOf(ticket.getId()), ipAddress);

        return toResponse(request);
    }

    @Transactional
    public QuickFixRequestResponse reviewRequest(
            ClassFixUserPrincipal principal, Long requestId, ReviewQuickFixRequest requestDto, String ipAddress) {
        if (principal.getRole() != UserRole.MAINTENANCE_WORKER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }

        User reviewer = requireUser(principal.getId());
        if (reviewer.getStatus() != UserStatus.ACTIVE
                || (requestDto.workerId() != null && !requestDto.workerId().isBlank()
                && !reviewer.canDispatchMaintenance())
                || (!reviewer.canDispatchMaintenance()
                && userRepository.existsByRoleAndStatusAndMaintenanceCoordinatorTrue(
                        UserRole.MAINTENANCE_WORKER, UserStatus.ACTIVE))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
        QuickFixRequest request = quickFixRequestRepository.findForUpdate(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "quickfix_request_not_found"));

        if (request.getAssignedWorker() != null
                && !request.getAssignedWorker().getId().equals(reviewer.getId())
                && !reviewer.canDispatchMaintenance()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
        String action = requestDto.action() == null ? "" : requestDto.action().trim().toUpperCase();
        boolean reassignInProgress = reviewer.canDispatchMaintenance() && "ACCEPT".equals(action)
                && request.getStatus() == QuickFixStatus.IN_PROGRESS;
        if (request.getStatus() != QuickFixStatus.REQUESTED && request.getStatus() != QuickFixStatus.ACCEPTED
                && !reassignInProgress) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_quickfix_status");
        }

        Ticket ticket = request.getTicket();
        QuickFixStatus fromStatus = request.getStatus();
        TicketStatus fromTicketStatus = ticket.getStatus();

        if ("ACCEPT".equals(action)) {
            if (reviewer.isMaintenanceCoordinator() && (requestDto.workerId() == null || requestDto.workerId().isBlank())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "worker_required");
            }
            request.setStatus(QuickFixStatus.ACCEPTED);
            request.setReviewedBy(reviewer);
            request.setReviewedAt(Instant.now());
            request.setReviewReason(requestDto.reason() != null ? requestDto.reason().trim() : null);

            // Handle optional technician assignment during acceptance
            if (requestDto.workerId() != null && !requestDto.workerId().isBlank()) {
                Long workerId = parseId(requestDto.workerId());
                User worker = userRepository.findById(workerId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_worker"));
                if (worker.getRole() != UserRole.MAINTENANCE_WORKER || worker.getStatus() != UserStatus.ACTIVE
                        || worker.isMaintenanceCoordinator() || worker.getWorkerAvailability() == WorkerAvailability.UNAVAILABLE) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_worker");
                }

                // End previous assignment if any
                ticketAssignmentRepository.findByTicket_IdAndEndedAtIsNull(ticket.getId())
                        .ifPresent(existing -> {
                            existing.setEndedAt(Instant.now());
                            ticketAssignmentRepository.save(existing);
                        });

                TicketAssignment assignment = new TicketAssignment();
                assignment.setTicket(ticket);
                assignment.setWorker(worker);
                assignment.setAssignedBy(reviewer);
                assignment.setAssignedAt(Instant.now());
                ticketAssignmentRepository.save(assignment);

                request.setAssignedWorker(worker);
                request.setAssignedAt(Instant.now());
                ticket.setStatus(TicketStatus.ASSIGNED);
            } else {
                // A technician may accept the work directly.
                ticketAssignmentRepository.findByTicket_IdAndEndedAtIsNull(ticket.getId())
                        .ifPresent(existing -> {
                            existing.setEndedAt(Instant.now());
                            ticketAssignmentRepository.save(existing);
                        });

                TicketAssignment assignment = new TicketAssignment();
                assignment.setTicket(ticket);
                assignment.setWorker(reviewer);
                assignment.setAssignedBy(reviewer);
                assignment.setAssignedAt(Instant.now());
                ticketAssignmentRepository.save(assignment);

                request.setAssignedWorker(reviewer);
                request.setAssignedAt(Instant.now());
                ticket.setStatus(TicketStatus.ASSIGNED);
            }

            ticketRepository.save(ticket);
            quickFixRequestRepository.save(request);

            recordQuickFixEvent(request, fromStatus, QuickFixStatus.ACCEPTED, reviewer,
                    requestDto.reason() != null ? requestDto.reason().trim() : "QuickFix request accepted");

            TicketEvent ticketEvent = new TicketEvent();
            ticketEvent.setTicket(ticket);
            ticketEvent.setFromStatus(fromTicketStatus);
            ticketEvent.setToStatus(ticket.getStatus());
            ticketEvent.setActor(reviewer);
            ticketEvent.setNote("QuickFix accepted for rapid resolution");
            ticketEventRepository.save(ticketEvent);

            notificationService.notifyQuickFixAccepted(ticket, reviewer, request.getAssignedWorker());
            notificationService.notifyCoordinatorProgress(ticket, reviewer, "QuickFix accepted and assigned",
                    "Assigned to " + request.getAssignedWorker().getDisplayName() + ".");
            auditService.record(reviewer.getId(), AuditActions.QUICKFIX_ACCEPTED, "ticket", String.valueOf(ticket.getId()), ipAddress);

        } else if ("DECLINE".equals(action)) {
            if (requestDto.reason() == null || requestDto.reason().trim().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "decline_reason_required");
            }
            String reason = requestDto.reason().trim();

            request.setStatus(QuickFixStatus.DECLINED);
            request.setReviewedBy(reviewer);
            request.setReviewedAt(Instant.now());
            request.setReviewReason(reason);
            quickFixRequestRepository.save(request);

            // Revert ticket to standard channel
            ticket.setChannel(TicketChannel.STANDARD);
            ticket.setStatus(TicketStatus.UNDER_REVIEW);
            ticketRepository.save(ticket);

            recordQuickFixEvent(request, fromStatus, QuickFixStatus.DECLINED, reviewer, reason);

            TicketEvent ticketEvent = new TicketEvent();
            ticketEvent.setTicket(ticket);
            ticketEvent.setFromStatus(TicketStatus.SUBMITTED);
            ticketEvent.setToStatus(TicketStatus.UNDER_REVIEW);
            ticketEvent.setActor(reviewer);
            ticketEvent.setNote("QuickFix declined (routed to standard maintenance): " + reason);
            ticketEventRepository.save(ticketEvent);

            notificationService.notifyQuickFixDeclined(ticket, reason, reviewer);
            notificationService.notifyCoordinatorProgress(ticket, reviewer, "QuickFix returned to standard maintenance", reason);
            auditService.record(reviewer.getId(), AuditActions.QUICKFIX_DECLINED, "ticket", String.valueOf(ticket.getId()), ipAddress);

        } else if ("ESCALATE".equals(action)) {
            if (requestDto.reason() == null || requestDto.reason().trim().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "escalation_reason_required");
            }
            String reason = requestDto.reason().trim();

            request.setStatus(QuickFixStatus.ESCALATED);
            request.setReviewedBy(reviewer);
            request.setReviewedAt(Instant.now());
            request.setReviewReason(reason);
            quickFixRequestRepository.save(request);

            ticket.setChannel(TicketChannel.STANDARD);
            ticket.setStatus(TicketStatus.ESCALATED);
            ticketRepository.save(ticket);

            recordQuickFixEvent(request, fromStatus, QuickFixStatus.ESCALATED, reviewer, reason);

            TicketEvent ticketEvent = new TicketEvent();
            ticketEvent.setTicket(ticket);
            ticketEvent.setFromStatus(ticket.getStatus());
            ticketEvent.setToStatus(TicketStatus.ESCALATED);
            ticketEvent.setActor(reviewer);
            ticketEvent.setNote("QuickFix escalated to regular maintenance: " + reason);
            ticketEventRepository.save(ticketEvent);

            notificationService.notifyTicketEscalated(ticket, reviewer, reason);
            auditService.record(reviewer.getId(), AuditActions.QUICKFIX_ESCALATED, "ticket", String.valueOf(ticket.getId()), ipAddress);

        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_review_action");
        }

        return toResponse(request);
    }

    @Transactional
    public QuickFixRequestResponse startWork(ClassFixUserPrincipal principal, Long requestId, String ipAddress) {
        if (principal.getRole() != UserRole.MAINTENANCE_WORKER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }

        User actor = requireUser(principal.getId());
        if (actor.getStatus() != UserStatus.ACTIVE || actor.isMaintenanceCoordinator()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
        QuickFixRequest request = quickFixRequestRepository.findForUpdate(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "quickfix_request_not_found"));

        if (request.getStatus() != QuickFixStatus.ACCEPTED && request.getStatus() != QuickFixStatus.REQUESTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_quickfix_status");
        }

        // If unassigned, actor claims the work
        if (request.getAssignedWorker() == null) {
            if (userRepository.existsByRoleAndStatusAndMaintenanceCoordinatorTrue(
                    UserRole.MAINTENANCE_WORKER, UserStatus.ACTIVE)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "maintenance_dispatch_required");
            }
            request.setAssignedWorker(actor);
            request.setAssignedAt(Instant.now());

            TicketAssignment assignment = new TicketAssignment();
            assignment.setTicket(request.getTicket());
            assignment.setWorker(actor);
            assignment.setAssignedBy(actor);
            assignment.setAssignedAt(Instant.now());
            ticketAssignmentRepository.save(assignment);
        } else if (!request.getAssignedWorker().getId().equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "not_assigned_technician");
        }

        QuickFixStatus from = request.getStatus();
        request.setStatus(QuickFixStatus.IN_PROGRESS);
        quickFixRequestRepository.save(request);

        Ticket ticket = request.getTicket();
        ticket.setStatus(TicketStatus.IN_PROGRESS);
        ticketRepository.save(ticket);

        recordQuickFixEvent(request, from, QuickFixStatus.IN_PROGRESS, actor, "Technician started repair work");
        notificationService.notifyCoordinatorProgress(ticket, actor, "QuickFix repair started", null);

        TicketEvent ticketEvent = new TicketEvent();
        ticketEvent.setTicket(ticket);
        ticketEvent.setFromStatus(TicketStatus.ASSIGNED);
        ticketEvent.setToStatus(TicketStatus.IN_PROGRESS);
        ticketEvent.setActor(actor);
        ticketEvent.setNote("Technician started repair work");
        ticketEventRepository.save(ticketEvent);

        return toResponse(request);
    }

    @Transactional
    public QuickFixRequestResponse resolveRequest(
            ClassFixUserPrincipal principal, Long requestId, ResolveQuickFixRequest resolveDto, String ipAddress) {
        if (principal.getRole() != UserRole.MAINTENANCE_WORKER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }

        if (resolveDto.note() == null || resolveDto.note().trim().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "resolution_note_required");
        }

        User actor = requireUser(principal.getId());
        if (actor.getStatus() != UserStatus.ACTIVE || actor.isMaintenanceCoordinator()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
        QuickFixRequest request = quickFixRequestRepository.findForUpdate(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "quickfix_request_not_found"));

        if (request.getStatus() != QuickFixStatus.IN_PROGRESS && request.getStatus() != QuickFixStatus.ACCEPTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_quickfix_status");
        }

        if (request.getAssignedWorker() != null
                && !request.getAssignedWorker().getId().equals(actor.getId())
               ) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "not_assigned_technician");
        }

        String note = resolveDto.note().trim();
        QuickFixStatus from = request.getStatus();
        request.setStatus(QuickFixStatus.RESOLVED);
        request.setResolvedAt(Instant.now());
        request.setResolutionNote(note);
        quickFixRequestRepository.save(request);

        Ticket ticket = request.getTicket();
        ticket.setStatus(TicketStatus.VERIFICATION_PENDING);
        ticketRepository.save(ticket);

        recordQuickFixEvent(request, from, QuickFixStatus.RESOLVED, actor, note);

        TicketEvent ticketEvent = new TicketEvent();
        ticketEvent.setTicket(ticket);
        ticketEvent.setFromStatus(TicketStatus.IN_PROGRESS);
        ticketEvent.setToStatus(TicketStatus.VERIFICATION_PENDING);
        ticketEvent.setActor(actor);
        ticketEvent.setNote("QuickFix repair complete: " + note);
        ticketEventRepository.save(ticketEvent);

        notificationService.notifyTicketResolved(ticket, actor, note);
        notificationService.notifyCoordinatorProgress(ticket, actor, "QuickFix repaired and awaiting CR verification", note);
        auditService.record(actor.getId(), AuditActions.QUICKFIX_RESOLVED, "ticket", String.valueOf(ticket.getId()), ipAddress);

        return toResponse(request);
    }

    @Transactional
    public QuickFixRequestResponse verifyRequest(
            ClassFixUserPrincipal principal, Long requestId, VerifyQuickFixRequest verifyDto, String ipAddress) {
        User actor = requireUser(principal.getId());
        if (actor.getStatus() != UserStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
        QuickFixRequest request = quickFixRequestRepository.findForUpdate(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "quickfix_request_not_found"));

        Ticket ticket = request.getTicket();

        // The reporting class representative confirms the final outcome.
        if (principal.getRole() != UserRole.CR || !ticket.getReporter().getId().equals(actor.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }

        if (request.getStatus() != QuickFixStatus.RESOLVED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_quickfix_status");
        }

        if (verifyDto.confirmed()) {
            request.setVerifiedBy(actor);
            request.setVerifiedAt(Instant.now());
            request.setVerificationNote(verifyDto.note() != null && !verifyDto.note().isBlank() ? verifyDto.note().trim() : "Confirmed by CR");
            quickFixRequestRepository.save(request);

            ticket.setStatus(TicketStatus.VERIFIED);
            ticketRepository.save(ticket);

            recordQuickFixEvent(request, QuickFixStatus.RESOLVED, QuickFixStatus.RESOLVED, actor, "Resolution verified and confirmed");

            TicketEvent ticketEvent = new TicketEvent();
            ticketEvent.setTicket(ticket);
            ticketEvent.setFromStatus(TicketStatus.VERIFICATION_PENDING);
            ticketEvent.setToStatus(TicketStatus.VERIFIED);
            ticketEvent.setActor(actor);
            ticketEvent.setNote("Resolution verified and confirmed by CR");
            ticketEventRepository.save(ticketEvent);

            notificationService.notifyRepairVerified(ticket, actor, request.getAssignedWorker());
            auditService.record(actor.getId(), AuditActions.QUICKFIX_VERIFIED, "ticket", String.valueOf(ticket.getId()), ipAddress);

        } else {
            // Rejection requires a note explaining why it wasn't fixed
            if (verifyDto.note() == null || verifyDto.note().trim().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "rejection_note_required");
            }
            String note = verifyDto.note().trim();

            request.setStatus(QuickFixStatus.ESCALATED);
            request.setVerificationNote(note);
            quickFixRequestRepository.save(request);

            ticket.setChannel(TicketChannel.STANDARD);
            ticket.setStatus(TicketStatus.REJECTED_RESOLUTION);
            ticketRepository.save(ticket);

            recordQuickFixEvent(request, QuickFixStatus.RESOLVED, QuickFixStatus.ESCALATED, actor, "Resolution rejected: " + note);

            TicketEvent ticketEvent = new TicketEvent();
            ticketEvent.setTicket(ticket);
            ticketEvent.setFromStatus(TicketStatus.VERIFICATION_PENDING);
            ticketEvent.setToStatus(TicketStatus.REJECTED_RESOLUTION);
            ticketEvent.setActor(actor);
            ticketEvent.setNote("CR rejected resolution: " + note);
            ticketEventRepository.save(ticketEvent);

            notificationService.notifyTicketReopened(ticket, actor, note, request.getAssignedWorker());
            auditService.record(actor.getId(), AuditActions.QUICKFIX_ESCALATED, "ticket", String.valueOf(ticket.getId()), ipAddress);
        }

        return toResponse(request);
    }

    @Transactional(readOnly = true)
    public QuickFixRequestResponse getForTicket(ClassFixUserPrincipal principal, Long ticketId) {
        QuickFixRequest request = quickFixRequestRepository.findTopByTicket_IdOrderByCreatedAtDesc(ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "no_quickfix_for_ticket"));

        Ticket ticket = request.getTicket();
        validateVisibility(principal, ticket);

        return toResponse(request);
    }

    @Transactional(readOnly = true)
    public QuickFixRequestResponse getById(ClassFixUserPrincipal principal, Long requestId) {
        QuickFixRequest request = quickFixRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "quickfix_request_not_found"));

        validateVisibility(principal, request.getTicket());
        return toResponse(request);
    }

    @Transactional(readOnly = true)
    public List<QuickFixRequestResponse> listRequests(ClassFixUserPrincipal principal, QuickFixStatus statusFilter) {
        List<QuickFixRequest> requests;

        if (principal.getRole() == UserRole.CR) {
            requests = quickFixRequestRepository.findByRequestedBy_IdOrderByRequestedAtDesc(principal.getId());
            if (statusFilter != null) {
                requests = requests.stream().filter(r -> r.getStatus() == statusFilter).toList();
            }
        } else if (principal.getRole() == UserRole.MAINTENANCE_WORKER) {
            if (statusFilter != null) {
                requests = quickFixRequestRepository.findByStatusOrderByRequestedAtAsc(statusFilter);
            } else {
                requests = quickFixRequestRepository.findAllByOrderByRequestedAtDesc();
            }
        } else {
            // ADMIN
            if (statusFilter != null) {
                requests = quickFixRequestRepository.findByStatusOrderByRequestedAtAsc(statusFilter);
            } else {
                requests = quickFixRequestRepository.findAllByOrderByRequestedAtDesc();
            }
        }

        return requests.stream().map(this::toResponse).toList();
    }

    private void recordQuickFixEvent(
            QuickFixRequest request, QuickFixStatus fromStatus, QuickFixStatus toStatus, User actor, String note) {
        QuickFixEvent event = new QuickFixEvent();
        event.setRequest(request);
        event.setFromStatus(fromStatus);
        event.setToStatus(toStatus);
        event.setActor(actor);
        event.setNote(note);
        quickFixEventRepository.save(event);
    }


    private void validateVisibility(ClassFixUserPrincipal principal, Ticket ticket) {
        if (principal.getRole() == UserRole.ADMIN) {
            return;
        }
        if (principal.getRole() == UserRole.MAINTENANCE_WORKER) {
            return;
        }
        if (principal.getRole() == UserRole.CR) {
            if (ticket.getReporter().getId().equals(principal.getId())) {
                return;
            }
            if (classroomAuthorizationService.isAssignedActiveCr(principal.getId(), ticket.getClassroom())) {
                return;
            }
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
    }

    public QuickFixRequestResponse toResponse(QuickFixRequest request) {
        Ticket t = request.getTicket();
        Classroom c = t.getClassroom();

        List<QuickFixEventResponse> eventResponses = quickFixEventRepository.findByRequest_IdOrderByCreatedAtAsc(request.getId())
                .stream()
                .map(e -> new QuickFixEventResponse(
                        e.getId(),
                        e.getFromStatus(),
                        e.getToStatus(),
                        e.getActor().getDisplayName(),
                        e.getActor().getRole().name(),
                        e.getNote(),
                        e.getCreatedAt()))
                .toList();

        return new QuickFixRequestResponse(
                String.valueOf(request.getId()),
                String.valueOf(t.getId()),
                t.getDescription(),
                c.getCode(),
                c.getLabel(),
                t.getCategory(),
                t.getPriority().name(),
                t.getStatus().name(),
                request.getStatus(),
                String.valueOf(request.getRequestedBy().getId()),
                request.getRequestedBy().getDisplayName(),
                request.getRequestedAt(),
                request.getReviewedBy() != null ? String.valueOf(request.getReviewedBy().getId()) : null,
                request.getReviewedBy() != null ? request.getReviewedBy().getDisplayName() : null,
                request.getReviewedAt(),
                request.getReviewReason(),
                request.getAssignedWorker() != null ? String.valueOf(request.getAssignedWorker().getId()) : null,
                request.getAssignedWorker() != null ? request.getAssignedWorker().getDisplayName() : null,
                request.getAssignedAt(),
                request.getResolvedAt(),
                request.getResolutionNote(),
                request.getVerifiedBy() != null ? String.valueOf(request.getVerifiedBy().getId()) : null,
                request.getVerifiedBy() != null ? request.getVerifiedBy().getDisplayName() : null,
                request.getVerifiedAt(),
                request.getVerificationNote(),
                eventResponses
        );
    }

    private User requireUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "user_not_found"));
    }

    private static Long parseId(String val) {
        try {
            return Long.parseLong(val.trim());
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_id");
        }
    }
}
