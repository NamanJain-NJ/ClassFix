package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.domain.Asset;
import in.ac.kiet.classfix.domain.AssetStatus;
import in.ac.kiet.classfix.domain.AuditLog;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketChannel;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.AssetRepository;
import in.ac.kiet.classfix.repository.AuditLogRepository;
import in.ac.kiet.classfix.repository.ClassroomRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.web.dto.AdminOverviewResponse;
import in.ac.kiet.classfix.web.dto.AuditLogResponse;
import in.ac.kiet.classfix.web.dto.TicketResponse;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("hasRole('ADMIN')")
public class AdminOverviewService {

    private final UserRepository userRepository;
    private final ClassroomRepository classroomRepository;
    private final AssetRepository assetRepository;
    private final TicketRepository ticketRepository;
    private final AuditLogRepository auditLogRepository;
    private final TicketLifecycleService ticketLifecycleService;

    public AdminOverviewService(
            UserRepository userRepository,
            ClassroomRepository classroomRepository,
            AssetRepository assetRepository,
            TicketRepository ticketRepository,
            AuditLogRepository auditLogRepository,
            TicketLifecycleService ticketLifecycleService) {
        this.userRepository = userRepository;
        this.classroomRepository = classroomRepository;
        this.assetRepository = assetRepository;
        this.ticketRepository = ticketRepository;
        this.auditLogRepository = auditLogRepository;
        this.ticketLifecycleService = ticketLifecycleService;
    }

    @Transactional(readOnly = true)
    public AdminOverviewResponse getOverview() {
        List<User> users = userRepository.findAll();
        long crUsers = users.stream().filter(u -> u.getRole() == UserRole.CR).count();
        long workerUsers = users.stream().filter(u -> u.getRole() == UserRole.MAINTENANCE_WORKER).count();
        long adminUsers = users.stream().filter(u -> u.getRole() == UserRole.ADMIN).count();
        long activeUsers = users.stream().filter(u -> u.getStatus() == UserStatus.ACTIVE).count();
        long disabledUsers = users.stream().filter(u -> u.getStatus() == UserStatus.DISABLED).count();

        List<Classroom> classrooms = classroomRepository.findAll();
        long activeClassrooms = classrooms.stream().filter(Classroom::isActive).count();

        List<Asset> assets = assetRepository.findAll();
        long activeAssets = assets.stream().filter(a -> a.getStatus() == AssetStatus.ACTIVE).count();
        long retiredAssets = assets.stream().filter(a -> a.getStatus() == AssetStatus.RETIRED).count();


        List<Ticket> tickets = ticketRepository.findAllWithClassroom();
        long openTickets = tickets.stream()
                .filter(t -> t.getStatus() == TicketStatus.SUBMITTED
                        || t.getStatus() == TicketStatus.OPEN
                        || t.getStatus() == TicketStatus.UNDER_REVIEW
                        || t.getStatus() == TicketStatus.APPROVED)
                .count();

        long inProgressTickets = tickets.stream()
                .filter(t -> t.getStatus() == TicketStatus.ASSIGNED
                        || t.getStatus() == TicketStatus.IN_PROGRESS
                        || t.getStatus() == TicketStatus.REOPENED
                        || t.getStatus() == TicketStatus.REJECTED_RESOLUTION)
                .count();

        long onHoldTickets = tickets.stream()
                .filter(t -> t.getStatus() == TicketStatus.AWAITING_PARTS || t.getStatus() == TicketStatus.ESCALATED)
                .count();

        long resolvedTickets = tickets.stream()
                .filter(t -> t.getStatus() == TicketStatus.RESOLVED
                        || t.getStatus() == TicketStatus.VERIFICATION_PENDING
                        || t.getStatus() == TicketStatus.VERIFIED)
                .count();

        long closedTickets = tickets.stream()
                .filter(t -> t.getStatus() == TicketStatus.CLOSED
                        || t.getStatus() == TicketStatus.CANCELLED
                        || t.getStatus() == TicketStatus.REJECTED)
                .count();

        long quickFixTickets = tickets.stream()
                .filter(t -> t.getChannel() == TicketChannel.QUICKFIX)
                .count();

        List<AuditLogResponse> recentAudits = auditLogRepository
                .findAllWithActor(PageRequest.of(0, 10))
                .stream()
                .map(AdminOverviewService::toAuditResponse)
                .toList();

        List<TicketResponse> recentTickets = tickets.stream()
                .limit(10)
                .map(ticketLifecycleService::toResponse)
                .toList();

        return new AdminOverviewResponse(
                users.size(),
                crUsers,
                workerUsers,
                adminUsers,
                activeUsers,
                disabledUsers,
                classrooms.size(),
                activeClassrooms,
                assets.size(),
                activeAssets,
                retiredAssets,
                tickets.size(),

                openTickets,
                inProgressTickets,
                onHoldTickets,
                resolvedTickets,
                closedTickets,
                quickFixTickets,
                recentAudits,
                recentTickets);
    }

    public static AuditLogResponse toAuditResponse(AuditLog al) {
        String actorId = al.getActor() != null ? String.valueOf(al.getActor().getId()) : null;
        String actorName = al.getActor() != null ? al.getActor().getDisplayName() : "System";
        String actorRole = al.getActor() != null && al.getActor().getRole() != null
                ? al.getActor().getRole().name()
                : null;
        return new AuditLogResponse(
                String.valueOf(al.getId()),
                actorId,
                actorName,
                actorRole,
                al.getAction(),
                al.getEntityType(),
                al.getEntityId(),
                al.getIpAddress(),
                al.getCreatedAt() != null ? al.getCreatedAt().toString() : null);
    }
}
