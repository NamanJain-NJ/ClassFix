package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.Notification;
import in.ac.kiet.classfix.domain.NotificationType;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketChannel;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.notification.NotificationChannel;
import in.ac.kiet.classfix.repository.NotificationRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.web.dto.NotificationResponse;
import in.ac.kiet.classfix.web.dto.UnreadCountResponse;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final List<NotificationChannel> channels;

    public NotificationService(
            NotificationRepository notificationRepository,
            UserRepository userRepository,
            List<NotificationChannel> channels) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
        this.channels = channels;
    }

    @Transactional
    public Notification send(
            User recipient, NotificationType type, String title, String message, Ticket ticket) {
        if (recipient == null) {
            return null;
        }

        Notification notification =
                new Notification(recipient, type.name(), title, message, ticket);
        notification = notificationRepository.save(notification);

        for (NotificationChannel channel : channels) {
            try {
                if (channel.isEnabled()) {
                    channel.send(notification);
                }
            } catch (Exception ex) {
                log.warn(
                        "Error dispatching notification id={} via channel {}: {}",
                        notification.getId(),
                        channel.getChannelName(),
                        ex.getMessage());
            }
        }

        return notification;
    }

    @Transactional
    public void sendToUsers(
            List<User> recipients,
            NotificationType type,
            String title,
            String message,
            Ticket ticket) {
        if (recipients == null || recipients.isEmpty()) {
            return;
        }
        for (User recipient : recipients) {
            send(recipient, type, title, message, ticket);
        }
    }

    // --- High-level workflow notification triggers ---

    @Transactional
    public void notifyTicketSubmitted(Ticket ticket) {
        Classroom c = ticket.getClassroom();
        String room = c != null ? c.getCode() : "Unknown";

        List<User> coordinators = activeCoordinators();
        sendToUsers(
                coordinators.isEmpty() ? userRepository.findByRoleAndStatus(UserRole.ADMIN, UserStatus.ACTIVE) : coordinators,
                NotificationType.TICKET_SUBMITTED,
                "New Ticket Submitted: #" + ticket.getId(),
                "A new " + ticket.getCategory() + " ticket was reported in Room " + room + " ("
                        + ticket.getPriority() + " priority).",
                ticket);

        // Confirmation to reporter CR
        if (ticket.getReporter() != null) {
            send(
                    ticket.getReporter(),
                    NotificationType.TICKET_SUBMITTED,
                    "Ticket Submitted: #" + ticket.getId(),
                    "Your " + ticket.getCategory() + " maintenance report for Room " + room
                            + " has been received.",
                    ticket);
        }
    }

    @Transactional
    public void notifyTicketAssigned(Ticket ticket, User assignedWorker, User actor) {
        Classroom c = ticket.getClassroom();
        String room = c != null ? c.getCode() : "Unknown";

        // Alert assigned technician
        if (assignedWorker != null) {
            send(
                    assignedWorker,
                    NotificationType.TICKET_ASSIGNED,
                    "Ticket Assigned: #" + ticket.getId(),
                    "You have been assigned to ticket #" + ticket.getId() + " ("
                            + ticket.getCategory() + ") in Room " + room + ".",
                    ticket);
        }

        // Notify reporter CR
        if (ticket.getReporter() != null
                && (assignedWorker == null || !ticket.getReporter().getId().equals(assignedWorker.getId()))) {
            String workerName = assignedWorker != null ? assignedWorker.getDisplayName() : "technician";
            send(
                    ticket.getReporter(),
                    NotificationType.TICKET_ASSIGNED,
                    "Technician Assigned: #" + ticket.getId(),
                    "Technician " + workerName + " has been assigned to ticket #" + ticket.getId()
                            + " in Room " + room + ".",
                    ticket);
        }
    }

    @Transactional
    public void notifyQuickFixRequested(Ticket ticket, User requestedBy) {
        Classroom c = ticket.getClassroom();
        String room = c != null ? c.getCode() : "Unknown";

        List<User> workers =
                userRepository.findByRoleAndStatus(UserRole.MAINTENANCE_WORKER, UserStatus.ACTIVE);
        List<User> coordinators = workers.stream().filter(User::canDispatchMaintenance).toList();
        sendToUsers(
                coordinators.isEmpty() ? workers : coordinators,
                NotificationType.QUICKFIX_REQUESTED,
                "QuickFix Requested: #" + ticket.getId(),
                "QuickFix rapid intervention requested for " + ticket.getCategory() + " in Room "
                        + room + ".",
                ticket);

        if (requestedBy != null) {
            send(
                    requestedBy,
                    NotificationType.QUICKFIX_REQUESTED,
                    "QuickFix Requested: #" + ticket.getId(),
                    "QuickFix rapid response requested for ticket #" + ticket.getId() + ".",
                    ticket);
        }
    }

    @Transactional
    public void notifyQuickFixAccepted(Ticket ticket, User reviewer, User assignedWorker) {
        Classroom c = ticket.getClassroom();
        String room = c != null ? c.getCode() : "Unknown";

        if (ticket.getReporter() != null) {
            String workerNote = assignedWorker != null ? " and assigned to " + assignedWorker.getDisplayName() : "";
            send(
                    ticket.getReporter(),
                    NotificationType.QUICKFIX_ACCEPTED,
                    "QuickFix Accepted: #" + ticket.getId(),
                    "Your QuickFix request for Room " + room + " was accepted" + workerNote + ".",
                    ticket);
        }

        if (assignedWorker != null && (reviewer == null || !reviewer.getId().equals(assignedWorker.getId()))) {
            send(
                    assignedWorker,
                    NotificationType.TICKET_ASSIGNED,
                    "QuickFix Assigned: #" + ticket.getId(),
                    "You have been assigned to QuickFix ticket #" + ticket.getId() + " in Room " + room + ".",
                    ticket);
        }
    }

    @Transactional
    public void notifyQuickFixDeclined(Ticket ticket, String reason, User reviewer) {
        if (ticket.getReporter() != null) {
            send(
                    ticket.getReporter(),
                    NotificationType.QUICKFIX_DECLINED,
                    "QuickFix Declined: #" + ticket.getId(),
                    "Your QuickFix request for ticket #" + ticket.getId()
                            + " was declined and returned to standard maintenance. Reason: " + reason,
                    ticket);
        }
    }

    @Transactional
    public void notifyRepairStarted(Ticket ticket, User worker) {
        Classroom c = ticket.getClassroom();
        String room = c != null ? c.getCode() : "Unknown";
        String workerName = worker != null ? worker.getDisplayName() : "Technician";

        if (ticket.getReporter() != null) {
            send(
                    ticket.getReporter(),
                    NotificationType.REPAIR_STARTED,
                    "Repair In Progress: #" + ticket.getId(),
                    workerName + " has started repair work on ticket #" + ticket.getId()
                            + " in Room " + room + ".",
                    ticket);
        }
    }

    @Transactional
    public void notifyTicketResolved(Ticket ticket, User worker, String resolutionNotes) {
        Classroom c = ticket.getClassroom();
        String room = c != null ? c.getCode() : "Unknown";

        if (ticket.getReporter() != null) {
            send(
                    ticket.getReporter(),
                    NotificationType.TICKET_RESOLVED,
                    "Ticket Resolved: #" + ticket.getId(),
                    "Ticket #" + ticket.getId() + " in Room " + room + " has been resolved: \""
                            + resolutionNotes + "\".",
                    ticket);

            send(
                    ticket.getReporter(),
                    NotificationType.VERIFICATION_PENDING,
                    "Action Required: Verify Ticket #" + ticket.getId(),
                    "Please inspect the repaired equipment in Room " + room
                            + " and verify resolution.",
                    ticket);
        }
    }

    @Transactional
    public void notifyTicketAwaitingParts(Ticket ticket, User technician, String note) {
        String room = ticket.getClassroom().getCode();
        String excerpt = notificationExcerpt(note);
        List<User> coordinators = activeCoordinators();
        sendToUsers(coordinators, NotificationType.TICKET_AWAITING_PARTS,
                "Awaiting parts: #" + ticket.getId(),
                technician.getDisplayName() + " put ticket #" + ticket.getId() + " in Room " + room
                        + " on hold for spare parts. " + excerpt,
                ticket);
    }

    @Transactional
    public void notifyRepairReadyForMaintenanceReview(Ticket ticket) {
        List<User> coordinators = activeCoordinators();
        sendToUsers(coordinators, NotificationType.MAINTENANCE_REVIEW_REQUIRED,
                "Maintenance review required: #" + ticket.getId(),
                "Check the completed repair before sending it to the class representative for verification.",
                ticket);
    }

    @Transactional
    public void notifyTicketReopened(Ticket ticket, User actor, String reason, User activeWorker) {
        Classroom c = ticket.getClassroom();
        String room = c != null ? c.getCode() : "Unknown";
        String actorName = actor != null ? actor.getDisplayName() : "User";

        if (activeWorker != null) {
            send(
                    activeWorker,
                    NotificationType.TICKET_REOPENED,
                    "Ticket Reopened: #" + ticket.getId(),
                    "Ticket #" + ticket.getId() + " in Room " + room + " was reopened by "
                            + actorName + ": \"" + reason + "\".",
                    ticket);
        }

        List<User> recipients = ticket.getChannel() == TicketChannel.STANDARD
                ? activeCoordinators()
                : userRepository.findByRoleAndStatus(UserRole.MAINTENANCE_WORKER, UserStatus.ACTIVE);
        sendToUsers(
                recipients.stream().filter(user -> activeWorker == null || !user.getId().equals(activeWorker.getId())).toList(),
                NotificationType.TICKET_REOPENED,
                "Ticket Reopened: #" + ticket.getId(),
                "Ticket #" + ticket.getId() + " in Room " + room + " was reopened by "
                        + actorName + ": \"" + reason + "\".",
                ticket);
    }

    @Transactional
    public void notifyRepairVerified(Ticket ticket, User reviewer, User technician) {
        String title = "Repair verified: #" + ticket.getId();
        String message = reviewer.getDisplayName() + " confirmed that ticket #" + ticket.getId() + " was fixed.";
        send(technician, NotificationType.REPAIR_VERIFIED, title, message, ticket);
        sendToUsers(activeCoordinators(), NotificationType.REPAIR_VERIFIED, title, message, ticket);
    }

    @Transactional
    public void notifyCoordinatorProgress(Ticket ticket, User actor, String update, String note) {
        String room = ticket.getClassroom().getCode();
        String detail = actor.getDisplayName() + " updated ticket #" + ticket.getId() + " in Room " + room + ".";
        if (note != null && !note.isBlank()) {
            detail += " " + notificationExcerpt(note);
        }
        sendToUsers(activeCoordinators(), NotificationType.TICKET_PROGRESS,
                update + ": #" + ticket.getId(), detail, ticket);
    }

    private List<User> activeCoordinators() {
        return userRepository.findByRoleAndStatus(UserRole.MAINTENANCE_WORKER, UserStatus.ACTIVE)
                .stream().filter(User::canDispatchMaintenance).toList();
    }

    private static String notificationExcerpt(String note) {
        return note.codePointCount(0, note.length()) > 500
                ? note.substring(0, note.offsetByCodePoints(0, 500)) + "…"
                : note;
    }

    @Transactional
    public void notifyTicketEscalated(Ticket ticket, User actor, String reason) {
        Classroom c = ticket.getClassroom();
        String room = c != null ? c.getCode() : "Unknown";

        List<User> staff =
                userRepository.findByRoleAndStatus(UserRole.MAINTENANCE_WORKER, UserStatus.ACTIVE);
        sendToUsers(
                staff,
                NotificationType.TICKET_ESCALATED,
                "Ticket Escalated: #" + ticket.getId(),
                "Ticket #" + ticket.getId() + " in Room " + room + " has been escalated: \""
                        + reason + "\".",
                ticket);

        List<User> admins =
                userRepository.findByRoleAndStatus(UserRole.ADMIN, UserStatus.ACTIVE);
        sendToUsers(
                admins,
                NotificationType.TICKET_ESCALATED,
                "Ticket Escalated: #" + ticket.getId(),
                "Ticket #" + ticket.getId() + " in Room " + room + " escalated: \""
                        + reason + "\".",
                ticket);

        if (ticket.getReporter() != null && actor != null
                && !ticket.getReporter().getId().equals(actor.getId())) {
            send(
                    ticket.getReporter(),
                    NotificationType.TICKET_ESCALATED,
                    "Ticket Escalated: #" + ticket.getId(),
                    "Ticket #" + ticket.getId() + " has been escalated for specialized attention: \""
                            + reason + "\".",
                    ticket);
        }
    }

    // --- Query and status management ---

    @Transactional(readOnly = true)
    public List<NotificationResponse> listNotifications(
            ClassFixUserPrincipal principal, boolean unreadOnly) {
        List<Notification> list = unreadOnly
                ? notificationRepository.findUnreadByRecipientIdWithTicket(principal.getId())
                : notificationRepository.findByRecipientIdWithTicket(principal.getId());
        return list.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public UnreadCountResponse getUnreadCount(ClassFixUserPrincipal principal) {
        long count = notificationRepository.countByRecipient_IdAndReadAtIsNull(principal.getId());
        return new UnreadCountResponse(count);
    }

    @Transactional
    public NotificationResponse markAsRead(ClassFixUserPrincipal principal, Long notificationId) {
        Notification notification = notificationRepository
                .findByIdAndRecipient_Id(notificationId, principal.getId())
                .orElse(null);

        if (notification == null) {
            // Check if notification exists for another user to return 403 vs 404
            if (notificationRepository.existsById(notificationId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
            }
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "notification_not_found");
        }

        if (notification.getReadAt() == null) {
            notification.setReadAt(Instant.now());
            notification = notificationRepository.save(notification);
        }

        return toResponse(notification);
    }

    @Transactional
    public int markAllAsRead(ClassFixUserPrincipal principal) {
        return notificationRepository.markAllAsRead(principal.getId(), Instant.now());
    }

    public NotificationResponse toResponse(Notification n) {
        Ticket t = n.getTicket();
        String ticketId = t != null ? String.valueOf(t.getId()) : null;
        String category = t != null ? t.getCategory() : null;
        String classroomCode = t != null && t.getClassroom() != null ? t.getClassroom().getCode() : null;

        return new NotificationResponse(
                n.getId(),
                n.getType(),
                n.getTitle(),
                n.getMessage(),
                ticketId,
                category,
                classroomCode,
                n.getReadAt() != null,
                n.getReadAt(),
                n.getCreatedAt());
    }
}

