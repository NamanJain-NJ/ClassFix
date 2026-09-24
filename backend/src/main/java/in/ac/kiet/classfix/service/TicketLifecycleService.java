package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.audit.AuditActions;
import in.ac.kiet.classfix.audit.AuditService;
import in.ac.kiet.classfix.domain.Attachment;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.ClassroomAssignment;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketAssignment;
import in.ac.kiet.classfix.domain.TicketEvent;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.AttachmentRepository;
import in.ac.kiet.classfix.repository.ClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.TicketAssignmentRepository;
import in.ac.kiet.classfix.repository.TicketEventRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.web.dto.AllowedTransitionResponse;
import in.ac.kiet.classfix.web.dto.AttachmentResponse;
import in.ac.kiet.classfix.web.dto.TicketEventResponse;
import in.ac.kiet.classfix.web.dto.TicketResponse;
import in.ac.kiet.classfix.web.dto.TicketTransitionRequest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class TicketLifecycleService {

    private final TicketRepository ticketRepository;
    private final TicketEventRepository ticketEventRepository;
    private final TicketAssignmentRepository ticketAssignmentRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final ClassroomAssignmentRepository classroomAssignmentRepository;
    private final AttachmentRepository attachmentRepository;
    private final NotificationService notificationService;

    public TicketLifecycleService(
            TicketRepository ticketRepository,
            TicketEventRepository ticketEventRepository,
            TicketAssignmentRepository ticketAssignmentRepository,
            UserRepository userRepository,
            AuditService auditService,
            ClassroomAssignmentRepository classroomAssignmentRepository,
            AttachmentRepository attachmentRepository,
            NotificationService notificationService) {
        this.ticketRepository = ticketRepository;
        this.ticketEventRepository = ticketEventRepository;
        this.ticketAssignmentRepository = ticketAssignmentRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.classroomAssignmentRepository = classroomAssignmentRepository;
        this.attachmentRepository = attachmentRepository;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public List<AllowedTransitionResponse> getAllowedTransitions(ClassFixUserPrincipal principal, Long ticketId) {
        Ticket ticket = requireVisibleTicket(principal, ticketId);
        UserRole role = principal.getRole();
        TicketStatus current = ticket.getStatus();
        List<AllowedTransitionResponse> transitions = new ArrayList<>();

        if (role == UserRole.CR) {
            if (isReporter(ticket, principal.getId())) {
                if (current == TicketStatus.SUBMITTED || current == TicketStatus.OPEN || current == TicketStatus.UNDER_REVIEW) {
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.CANCELLED.name(), "Cancel Request", false, null, "destructive"));
                } else if (current == TicketStatus.RESOLVED || current == TicketStatus.VERIFICATION_PENDING) {
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.VERIFIED.name(), "Confirm Fix", false, null, "primary"));
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.CLOSED.name(), "Close Ticket", false, null, "default"));
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.REOPENED.name(), "Send Back / Reopen", true, "Explain what is still not working...", "destructive"));
                } else if (current == TicketStatus.VERIFIED) {
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.CLOSED.name(), "Close Ticket", false, null, "default"));
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.REOPENED.name(), "Reopen Ticket", true, "Why is this issue recurring?...", "destructive"));
                }
            }
        } else if (role == UserRole.MAINTENANCE_WORKER) {
            boolean isAssigned = ticketAssignmentRepository.existsByTicket_IdAndWorker_IdAndEndedAtIsNull(ticket.getId(), principal.getId());
            if (isAssigned) {
                if (current == TicketStatus.ASSIGNED) {
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.IN_PROGRESS.name(), "Start Work", false, null, "primary"));
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.ESCALATED.name(), "Escalate Issue", true, "Reason for escalation...", "destructive"));
                } else if (current == TicketStatus.IN_PROGRESS) {
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.AWAITING_PARTS.name(), "Hold for Parts", true, "Specify required parts or materials...", "warning"));
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.RESOLVED.name(), "Mark Resolved", true, "Describe the fix performed...", "primary"));
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.VERIFICATION_PENDING.name(), "Request Verification", true, "Describe fix for CR verification...", "primary"));
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.ESCALATED.name(), "Escalate Issue", true, "Reason for escalation...", "destructive"));
                } else if (current == TicketStatus.AWAITING_PARTS) {
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.IN_PROGRESS.name(), "Resume Work", false, null, "primary"));
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.RESOLVED.name(), "Mark Resolved", true, "Describe the fix performed...", "primary"));
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.ESCALATED.name(), "Escalate Issue", true, "Reason for escalation...", "destructive"));
                } else if (current == TicketStatus.REOPENED || current == TicketStatus.REJECTED_RESOLUTION) {
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.IN_PROGRESS.name(), "Resume Work", false, null, "primary"));
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.ESCALATED.name(), "Escalate Issue", true, "Reason for escalation...", "destructive"));
                } else if (current == TicketStatus.ESCALATED) {
                    transitions.add(new AllowedTransitionResponse(
                            TicketStatus.IN_PROGRESS.name(), "Resume Work", false, null, "primary"));
                }
            }
        } else if (role == UserRole.ADMIN) {
            if (current == TicketStatus.SUBMITTED || current == TicketStatus.OPEN) {
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.UNDER_REVIEW.name(), "Mark Under Review", false, null, "default"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.APPROVED.name(), "Approve Ticket", false, null, "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.ASSIGNED.name(), "Assign Worker", false, null, "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.REJECTED.name(), "Reject Ticket", true, "Reason for rejection...", "destructive"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.CANCELLED.name(), "Cancel Ticket", false, null, "destructive"));
            } else if (current == TicketStatus.UNDER_REVIEW) {
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.APPROVED.name(), "Approve Ticket", false, null, "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.ASSIGNED.name(), "Assign Worker", false, null, "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.REJECTED.name(), "Reject Ticket", true, "Reason for rejection...", "destructive"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.CANCELLED.name(), "Cancel Ticket", false, null, "destructive"));
            } else if (current == TicketStatus.APPROVED) {
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.ASSIGNED.name(), "Assign Worker", false, null, "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.REJECTED.name(), "Reject Ticket", true, "Reason for rejection...", "destructive"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.CANCELLED.name(), "Cancel Ticket", false, null, "destructive"));
            } else if (current == TicketStatus.ASSIGNED) {
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.IN_PROGRESS.name(), "Start Work", false, null, "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.ASSIGNED.name(), "Reassign Worker", false, null, "default"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.ESCALATED.name(), "Escalate Issue", true, "Reason for escalation...", "destructive"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.CANCELLED.name(), "Cancel Ticket", false, null, "destructive"));
            } else if (current == TicketStatus.IN_PROGRESS) {
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.AWAITING_PARTS.name(), "Hold for Parts", true, "Specify parts needed...", "warning"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.RESOLVED.name(), "Mark Resolved", true, "Describe the fix performed...", "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.VERIFICATION_PENDING.name(), "Request Verification", true, "Describe fix...", "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.ESCALATED.name(), "Escalate Issue", true, "Reason for escalation...", "destructive"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.ASSIGNED.name(), "Reassign Worker", false, null, "default"));
            } else if (current == TicketStatus.AWAITING_PARTS) {
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.IN_PROGRESS.name(), "Resume Work", false, null, "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.RESOLVED.name(), "Mark Resolved", true, "Describe the fix performed...", "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.ESCALATED.name(), "Escalate Issue", true, "Reason for escalation...", "destructive"));
            } else if (current == TicketStatus.RESOLVED || current == TicketStatus.VERIFICATION_PENDING) {
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.VERIFIED.name(), "Confirm Fix", false, null, "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.CLOSED.name(), "Close Ticket", false, null, "default"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.REOPENED.name(), "Reopen Ticket", true, "Reason for reopening...", "destructive"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.ASSIGNED.name(), "Reassign Worker", false, null, "default"));
            } else if (current == TicketStatus.REOPENED || current == TicketStatus.REJECTED_RESOLUTION) {
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.IN_PROGRESS.name(), "Resume Work", false, null, "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.ASSIGNED.name(), "Reassign Worker", false, null, "default"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.ESCALATED.name(), "Escalate Issue", true, "Reason for escalation...", "destructive"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.CLOSED.name(), "Close Ticket", true, "Closure justification...", "default"));
            } else if (current == TicketStatus.ESCALATED) {
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.ASSIGNED.name(), "Assign Specialist", false, null, "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.IN_PROGRESS.name(), "Resume Work", false, null, "primary"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.CLOSED.name(), "Close Ticket", true, "Closure summary...", "default"));
            } else if (current == TicketStatus.REJECTED) {
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.UNDER_REVIEW.name(), "Reconsider Ticket", false, null, "default"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.CLOSED.name(), "Close Ticket", false, null, "default"));
            } else if (current == TicketStatus.VERIFIED) {
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.CLOSED.name(), "Close Ticket", false, null, "default"));
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.REOPENED.name(), "Reopen Ticket", true, "Reason for reopening...", "destructive"));
            } else if (current == TicketStatus.CLOSED) {
                transitions.add(new AllowedTransitionResponse(
                        TicketStatus.REOPENED.name(), "Reopen Ticket", true, "Reason for reopening...", "warning"));
            }
        }

        return transitions;
    }

    @Transactional
    public TicketResponse executeTransition(
            ClassFixUserPrincipal principal, Long ticketId, TicketTransitionRequest request, String ipAddress) {
        if (request == null || request.targetStatus() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_target_status");
        }

        Ticket ticket = requireVisibleTicket(principal, ticketId);
        TicketStatus current = ticket.getStatus();
        TicketStatus target = request.targetStatus();
        UserRole role = principal.getRole();
        User actor = requireUser(principal.getId());

        // Validate role transition permissions and state machine rules
        validateTransition(principal, ticket, current, target);

        // Enforce mandatory notes where required
        String note = request.note() == null ? "" : request.note().trim();
        validateNoteRequirement(current, target, role, note);

        // If note is empty and transition allows default fallback note
        String resolvedNote = note.isBlank() ? defaultNoteForTransition(current, target) : note;

        User assignedWorker = null;

        // Handle worker assignment if moving to ASSIGNED
        if (target == TicketStatus.ASSIGNED) {
            if (role != UserRole.ADMIN) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
            }
            if (request.workerId() == null || request.workerId().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "worker_required");
            }
            Long workerUserId = parseId(request.workerId());
            User worker = userRepository.findById(workerUserId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_worker"));
            if (worker.getRole() != UserRole.MAINTENANCE_WORKER || worker.getStatus() != UserStatus.ACTIVE) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_worker");
            }

            assignedWorker = worker;

            // End any existing active assignment
            ticketAssignmentRepository.findByTicket_IdAndEndedAtIsNull(ticket.getId())
                    .ifPresent(existing -> {
                        existing.setEndedAt(Instant.now());
                        ticketAssignmentRepository.save(existing);
                    });

            // Create new active assignment
            TicketAssignment assignment = new TicketAssignment();
            assignment.setTicket(ticket);
            assignment.setWorker(worker);
            assignment.setAssignedBy(actor);
            assignment.setAssignedAt(Instant.now());
            ticketAssignmentRepository.save(assignment);

            if (resolvedNote.equals(defaultNoteForTransition(current, target))) {
                resolvedNote = "Assigned to " + worker.getDisplayName();
            }
        }

        // End active assignment when entering terminal/completed states
        if (target == TicketStatus.CLOSED || target == TicketStatus.CANCELLED) {
            ticketAssignmentRepository.findByTicket_IdAndEndedAtIsNull(ticket.getId())
                    .ifPresent(existing -> {
                        existing.setEndedAt(Instant.now());
                        ticketAssignmentRepository.save(existing);
                    });
        }

        // Apply status update
        ticket.setStatus(target);
        ticketRepository.save(ticket);

        // Record immutable status transition event
        TicketEvent event = new TicketEvent();
        event.setTicket(ticket);
        event.setFromStatus(current);
        event.setToStatus(target);
        event.setActor(actor);
        event.setNote(resolvedNote);
        ticketEventRepository.save(event);

        // Record audit log for notable workflow transitions
        recordAudit(actor, ticket, target, ipAddress);

        // Dispatch in-app notifications
        if (target == TicketStatus.ASSIGNED) {
            notificationService.notifyTicketAssigned(ticket, assignedWorker, actor);
        } else if (target == TicketStatus.IN_PROGRESS) {
            notificationService.notifyRepairStarted(ticket, actor);
        } else if (target == TicketStatus.RESOLVED || target == TicketStatus.VERIFICATION_PENDING) {
            notificationService.notifyTicketResolved(ticket, actor, resolvedNote);
        } else if (target == TicketStatus.REOPENED || target == TicketStatus.REJECTED_RESOLUTION) {
            User activeWorker = ticketAssignmentRepository.findByTicket_IdAndEndedAtIsNull(ticket.getId())
                    .map(TicketAssignment::getWorker).orElse(null);
            notificationService.notifyTicketReopened(ticket, actor, resolvedNote, activeWorker);
        } else if (target == TicketStatus.ESCALATED) {
            notificationService.notifyTicketEscalated(ticket, actor, resolvedNote);
        }

        return toResponse(ticket);
    }

    private void validateTransition(ClassFixUserPrincipal principal, Ticket ticket, TicketStatus current, TicketStatus target) {
        UserRole role = principal.getRole();

        // 1. Role: CR
        if (role == UserRole.CR) {
            if (!isReporter(ticket, principal.getId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
            }
            if (target == TicketStatus.CANCELLED) {
                if (current != TicketStatus.SUBMITTED && current != TicketStatus.OPEN && current != TicketStatus.UNDER_REVIEW) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.VERIFIED || target == TicketStatus.CLOSED) {
                if (current != TicketStatus.RESOLVED && current != TicketStatus.VERIFICATION_PENDING && current != TicketStatus.VERIFIED) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.REOPENED || target == TicketStatus.REJECTED_RESOLUTION) {
                if (current != TicketStatus.RESOLVED && current != TicketStatus.VERIFICATION_PENDING && current != TicketStatus.VERIFIED) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            // CR attempted unauthorized transition
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }

        // 2. Role: MAINTENANCE_WORKER
        if (role == UserRole.MAINTENANCE_WORKER) {
            // Worker cannot perform CR or Admin actions
            if (target == TicketStatus.VERIFIED || target == TicketStatus.APPROVED || target == TicketStatus.UNDER_REVIEW || target == TicketStatus.REJECTED) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
            }
            // Must be actively assigned to this ticket
            boolean isAssigned = ticketAssignmentRepository.existsByTicket_IdAndWorker_IdAndEndedAtIsNull(ticket.getId(), principal.getId());
            if (!isAssigned) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "worker_not_assigned");
            }

            if (target == TicketStatus.IN_PROGRESS) {
                if (current != TicketStatus.ASSIGNED && current != TicketStatus.AWAITING_PARTS
                        && current != TicketStatus.REOPENED && current != TicketStatus.REJECTED_RESOLUTION
                        && current != TicketStatus.ESCALATED) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.AWAITING_PARTS) {
                if (current != TicketStatus.IN_PROGRESS) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.RESOLVED || target == TicketStatus.VERIFICATION_PENDING) {
                if (current != TicketStatus.IN_PROGRESS && current != TicketStatus.AWAITING_PARTS) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.ESCALATED) {
                if (current != TicketStatus.ASSIGNED && current != TicketStatus.IN_PROGRESS
                        && current != TicketStatus.AWAITING_PARTS
                        && current != TicketStatus.REOPENED && current != TicketStatus.REJECTED_RESOLUTION) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }

        // 3. Role: ADMIN
        if (role == UserRole.ADMIN) {
            if (target == TicketStatus.UNDER_REVIEW) {
                if (current != TicketStatus.SUBMITTED && current != TicketStatus.OPEN && current != TicketStatus.REJECTED) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.APPROVED) {
                if (current != TicketStatus.SUBMITTED && current != TicketStatus.OPEN && current != TicketStatus.UNDER_REVIEW) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.ASSIGNED) {
                if (current == TicketStatus.CLOSED || current == TicketStatus.CANCELLED) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.REJECTED) {
                if (current != TicketStatus.SUBMITTED && current != TicketStatus.OPEN && current != TicketStatus.UNDER_REVIEW && current != TicketStatus.APPROVED) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.CANCELLED) {
                if (current == TicketStatus.CLOSED || current == TicketStatus.CANCELLED) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.IN_PROGRESS) {
                if (current != TicketStatus.ASSIGNED && current != TicketStatus.AWAITING_PARTS
                        && current != TicketStatus.REOPENED && current != TicketStatus.REJECTED_RESOLUTION
                        && current != TicketStatus.ESCALATED) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.AWAITING_PARTS) {
                if (current != TicketStatus.IN_PROGRESS) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.RESOLVED || target == TicketStatus.VERIFICATION_PENDING) {
                if (current != TicketStatus.IN_PROGRESS && current != TicketStatus.AWAITING_PARTS) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.ESCALATED) {
                if (current != TicketStatus.ASSIGNED && current != TicketStatus.IN_PROGRESS
                        && current != TicketStatus.AWAITING_PARTS
                        && current != TicketStatus.REOPENED && current != TicketStatus.REJECTED_RESOLUTION) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.VERIFIED) {
                if (current != TicketStatus.RESOLVED && current != TicketStatus.VERIFICATION_PENDING) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            if (target == TicketStatus.CLOSED) {
                return;
            }
            if (target == TicketStatus.REOPENED || target == TicketStatus.REJECTED_RESOLUTION) {
                if (current != TicketStatus.RESOLVED && current != TicketStatus.VERIFICATION_PENDING
                        && current != TicketStatus.VERIFIED && current != TicketStatus.CLOSED) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
                }
                return;
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, "invalid_ticket_transition");
        }

        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
    }

    private void validateNoteRequirement(TicketStatus current, TicketStatus target, UserRole role, String note) {
        if (target == TicketStatus.REJECTED && note.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "note_required");
        }
        if ((target == TicketStatus.REOPENED || target == TicketStatus.REJECTED_RESOLUTION) && note.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "note_required");
        }
        if (target == TicketStatus.AWAITING_PARTS && note.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "note_required");
        }
        if (target == TicketStatus.ESCALATED && note.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "note_required");
        }
        if ((target == TicketStatus.RESOLVED || target == TicketStatus.VERIFICATION_PENDING) && role == UserRole.MAINTENANCE_WORKER && note.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "note_required");
        }
        if (current == TicketStatus.CLOSED && target == TicketStatus.REOPENED && note.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "note_required");
        }
    }

    private static String defaultNoteForTransition(TicketStatus current, TicketStatus target) {
        return switch (target) {
            case SUBMITTED, OPEN -> "Report submitted";
            case UNDER_REVIEW -> "Administrative review initiated";
            case APPROVED -> "Ticket approved for maintenance";
            case ASSIGNED -> "Assigned to maintenance technician";
            case IN_PROGRESS -> "Work initiated";
            case AWAITING_PARTS -> "Work on hold awaiting parts";
            case RESOLVED -> "Work marked complete";
            case VERIFICATION_PENDING -> "Work completed; verification requested";
            case VERIFIED -> "Fix confirmed";
            case CLOSED -> "Ticket closed";
            case REOPENED, REJECTED_RESOLUTION -> "Ticket reopened";
            case REJECTED -> "Ticket rejected";
            case ESCALATED -> "Ticket escalated";
            case CANCELLED -> "Ticket cancelled";
        };
    }

    private void recordAudit(User actor, Ticket ticket, TicketStatus target, String ipAddress) {
        String action = switch (target) {
            case REJECTED -> AuditActions.TICKET_REJECTED;
            case ESCALATED -> AuditActions.TICKET_ESCALATED;
            case REOPENED, REJECTED_RESOLUTION -> AuditActions.TICKET_REOPENED;
            case CLOSED -> AuditActions.TICKET_CLOSED;
            case ASSIGNED -> AuditActions.TICKET_ASSIGNED;
            default -> AuditActions.TICKET_STATUS_CHANGED;
        };
        auditService.record(actor.getId(), action, "TICKET", String.valueOf(ticket.getId()), ipAddress);
    }

    Ticket requireVisibleTicket(ClassFixUserPrincipal principal, Long ticketId) {
        Ticket ticket = ticketRepository
                .findById(ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "ticket_not_found"));
        if (principal.getRole() == UserRole.ADMIN) {
            return ticket;
        }
        if (principal.getRole() == UserRole.CR && ticket.getReporter().getId().equals(principal.getId())) {
            return ticket;
        }
        if (principal.getRole() == UserRole.MAINTENANCE_WORKER) {
            if (ticketAssignmentRepository.existsByTicket_IdAndWorker_Id(ticket.getId(), principal.getId())) {
                return ticket;
            }
            boolean isClaimable = (ticket.getStatus() == TicketStatus.APPROVED)
                    || (ticket.getStatus() == TicketStatus.SUBMITTED && ticket.getChannel() == in.ac.kiet.classfix.domain.TicketChannel.QUICKFIX);
            if (isClaimable && ticketAssignmentRepository.findByTicket_IdAndEndedAtIsNull(ticket.getId()).isEmpty()) {
                return ticket;
            }
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");

    }

    private boolean isReporter(Ticket ticket, Long userId) {
        return ticket.getReporter().getId().equals(userId);
    }

    private User requireUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "unauthorized"));
    }

    private static Long parseId(String value) {
        try {
            return Long.valueOf(value);
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_request");
        }
    }

    public TicketResponse toResponse(Ticket ticket) {
        Instant created = ticket.getCreatedAt();
        Instant updated = ticket.getUpdatedAt();
        Classroom classroom = ticket.getClassroom();

        ClassroomAssignment currentAssignment = classroomAssignmentRepository
                .findCurrentByClassroomIds(List.of(classroom.getId()))
                .stream()
                .findFirst()
                .orElse(null);

        String departmentName = null;
        String programName = null;
        String yearLabel = null;
        String sectionName = null;
        if (currentAssignment != null && currentAssignment.getSection() != null) {
            var section = currentAssignment.getSection();
            sectionName = section.getName();
            yearLabel = section.getYearLabel();
            if (section.getProgram() != null) {
                programName = section.getProgram().getName();
                if (section.getProgram().getDepartment() != null) {
                    departmentName = section.getProgram().getDepartment().getName();
                }
            }
        }

        String assetId = ticket.getAsset() != null ? String.valueOf(ticket.getAsset().getId()) : null;
        String assetIdentifier = ticket.getAsset() != null ? ticket.getAsset().getIdentifier() : null;
        String assetType = ticket.getAsset() != null ? ticket.getAsset().getAssetType() : null;

        // Current active worker assignment
        Optional<TicketAssignment> activeAssignment = ticketAssignmentRepository.findByTicket_IdAndEndedAtIsNull(ticket.getId());
        String assignedWorkerId = activeAssignment.map(a -> String.valueOf(a.getWorker().getId())).orElse(null);
        String assignedWorkerName = activeAssignment.map(a -> a.getWorker().getDisplayName()).orElse(null);

        List<AttachmentResponse> attachments = attachmentRepository.findByTicket_IdOrderByCreatedAtAsc(ticket.getId()).stream()
                .map(a -> new AttachmentResponse(
                        String.valueOf(a.getId()),
                        a.getOriginalFilename(),
                        a.getContentType(),
                        a.getByteSize(),
                        "/api/tickets/" + ticket.getId() + "/attachments/" + a.getId()))
                .toList();

        List<TicketEventResponse> events = ticketEventRepository.findWithActorByTicketId(ticket.getId()).stream()
                .map(TicketLifecycleService::toEventResponse)
                .toList();

        return new TicketResponse(
                String.valueOf(ticket.getId()),
                String.valueOf(classroom.getId()),
                classroom.getCode(),
                classroom.getLabel(),
                departmentName,
                programName,
                yearLabel,
                sectionName,
                ticket.getCategory(),
                ticket.getPriority().name(),
                ticket.getChannel().name(),
                ticket.getStatus().name(),
                ticket.getDescription(),
                assetId,
                assetIdentifier,
                assetType,
                assignedWorkerId,
                assignedWorkerName,
                created == null ? null : created.toString(),
                updated == null ? null : updated.toString(),
                events,
                attachments);
    }

    public static TicketEventResponse toEventResponse(TicketEvent event) {
        String actorRole = event.getActor() != null && event.getActor().getRole() != null
                ? event.getActor().getRole().name()
                : null;
        return new TicketEventResponse(
                String.valueOf(event.getId()),
                event.getFromStatus() == null ? null : event.getFromStatus().name(),
                event.getToStatus().name(),
                event.getActor().getDisplayName(),
                actorRole,
                event.getNote(),
                event.getCreatedAt() == null ? null : event.getCreatedAt().toString());
    }
}

