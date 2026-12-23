package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.audit.AuditActions;
import in.ac.kiet.classfix.audit.AuditService;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.domain.WorkerAvailability;
import in.ac.kiet.classfix.web.dto.AssignedTicketSummary;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.web.dto.CreateClassroomRequest;
import in.ac.kiet.classfix.web.dto.CreateUserRequest;
import in.ac.kiet.classfix.web.dto.ResetPasswordRequest;
import in.ac.kiet.classfix.web.dto.UpdateUserRequest;
import in.ac.kiet.classfix.web.dto.UserDetailResponse;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
public class AdminUserService {

    private final UserRepository userRepository;
    private final CrClassroomAssignmentRepository crClassroomAssignmentRepository;
    private final TicketRepository ticketRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public AdminUserService(
            UserRepository userRepository,
            CrClassroomAssignmentRepository crClassroomAssignmentRepository,
            TicketRepository ticketRepository,
            PasswordEncoder passwordEncoder,
            AuditService auditService) {
        this.userRepository = userRepository;
        this.crClassroomAssignmentRepository = crClassroomAssignmentRepository;
        this.ticketRepository = ticketRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<UserDetailResponse> listUsers(ClassFixUserPrincipal principal, String query, String role, String status) {
        if (principal.isMaintenanceCoordinator()
                && (role == null || !UserRole.MAINTENANCE_WORKER.name().equalsIgnoreCase(role.trim()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
        return userRepository.findAll().stream()
                .filter(user -> !principal.isMaintenanceCoordinator() || !user.isMaintenanceCoordinator())
                .filter(u -> {
                    if (query != null && !query.isBlank()) {
                        String q = query.toLowerCase().trim();
                        boolean matchEmail = u.getEmail() != null && u.getEmail().toLowerCase().contains(q);
                        boolean matchName = u.getDisplayName() != null && u.getDisplayName().toLowerCase().contains(q);
                        if (!matchEmail && !matchName) return false;
                    }
                    if (role != null && !role.isBlank()) {
                        if (u.getRole() == null || !u.getRole().name().equalsIgnoreCase(role.trim())) {
                            return false;
                        }
                    }
                    if (status != null && !status.isBlank()) {
                        if (u.getStatus() == null || !u.getStatus().name().equalsIgnoreCase(status.trim())) {
                            return false;
                        }
                    }
                    return true;
                })
                .map(this::toDetailResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public UserDetailResponse getUser(ClassFixUserPrincipal principal, Long userId) {
        return toDetailResponse(requireManageableUser(principal, userId));
    }

    @Transactional
    public UserDetailResponse createUser(
            ClassFixUserPrincipal principal, CreateUserRequest request, String ipAddress) {
        requireAllowedWorkerChange(principal, request.role(), request.maintenanceCoordinator());
        Long actorId = principal != null ? principal.getId() : null;
        return toDetailResponse(createAccount(request, actorId, ipAddress));
    }

    @Transactional
    User createClassRepresentative(CreateClassroomRequest.NewCr request, Long actorId, String ipAddress) {
        return createAccount(new CreateUserRequest(request.email(), request.displayName(), UserRole.CR,
                request.password(), null, null, null, null, null, null), actorId, ipAddress);
    }

    private User createAccount(CreateUserRequest request, Long actorId, String ipAddress) {
        String cleanEmail = request.email().toLowerCase().trim();
        if (userRepository.findByEmailIgnoreCase(cleanEmail).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "email_already_exists");
        }

        if (request.password() == null || request.password().length() < 8) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "password_too_short");
        }

        User user = new User();
        user.setEmail(cleanEmail);
        user.setDisplayName(request.displayName().trim());
        user.setRole(request.role());
        user.setStatus(UserStatus.ACTIVE);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        if (user.getRole() == UserRole.MAINTENANCE_WORKER) {
            updateWorkerProfile(user, request.profession(), request.employeeId(), request.contactNumber(),
                    request.maintenanceUnit(), request.workerAvailability());
            if (request.maintenanceCoordinator() != null) {
                user.setMaintenanceCoordinator(request.maintenanceCoordinator());
            }
        } else {
            user.setMaintenanceCoordinator(false);
        }
        userRepository.save(user);

        auditService.record(actorId, AuditActions.USER_CREATED, "USER", String.valueOf(user.getId()), ipAddress);
        return user;
    }

    @Transactional
    public UserDetailResponse updateUser(
            ClassFixUserPrincipal principal, Long userId, UpdateUserRequest request, String ipAddress) {
        requireAllowedWorkerChange(principal, request.role(), request.maintenanceCoordinator());
        User user = requireManageableUser(principal, userId);

        if (principal != null && principal.getId().equals(user.getId())) {
            if (request.role() != null && request.role() != user.getRole()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "cannot_change_own_role");
            }
        }

        if (request.displayName() != null && !request.displayName().isBlank()) {
            user.setDisplayName(request.displayName().trim());
        }
        if (request.role() != null) {
            user.setRole(request.role());
        }
        if (user.getRole() == UserRole.MAINTENANCE_WORKER) {
            updateWorkerProfile(user, request.profession(), request.employeeId(), request.contactNumber(),
                    request.maintenanceUnit(), request.workerAvailability());
            if (request.maintenanceCoordinator() != null) {
                user.setMaintenanceCoordinator(request.maintenanceCoordinator());
            }
        } else {
            user.setMaintenanceCoordinator(false);
        }
        userRepository.save(user);

        Long actorId = principal != null ? principal.getId() : null;
        auditService.record(actorId, AuditActions.USER_UPDATED, "USER", String.valueOf(user.getId()), ipAddress);

        return toDetailResponse(user);
    }

    @Transactional
    public UserDetailResponse updateStatus(
            ClassFixUserPrincipal principal, Long userId, UserStatus status, String ipAddress) {
        User user = requireManageableUser(principal, userId);

        if (principal != null && principal.getId().equals(user.getId())) {
            if (status != UserStatus.ACTIVE) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "cannot_deactivate_self");
            }
        }

        user.setStatus(status);
        userRepository.save(user);

        Long actorId = principal != null ? principal.getId() : null;
        auditService.record(actorId, AuditActions.USER_STATUS_CHANGED, "USER", String.valueOf(user.getId()), ipAddress);

        return toDetailResponse(user);
    }

    @Transactional
    public UserDetailResponse resetPassword(
            ClassFixUserPrincipal principal, Long userId, ResetPasswordRequest request, String ipAddress) {
        User user = requireManageableUser(principal, userId);

        if (request.newPassword() == null || request.newPassword().length() < 8) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "password_too_short");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        Long actorId = principal != null ? principal.getId() : null;
        auditService.record(actorId, AuditActions.USER_PASSWORD_RESET, "USER", String.valueOf(user.getId()), ipAddress);

        return toDetailResponse(user);
    }

    @Transactional(readOnly = true)
    public List<AssignedTicketSummary> listAssignedTickets(Long userId) {
        User user = userRepository.findById(userId)
                .filter(account -> account.getRole() == UserRole.MAINTENANCE_WORKER && !account.isMaintenanceCoordinator())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "worker_not_found"));
        return ticketRepository.findAllActiveAssignedByWorkerId(user.getId()).stream()
                .map(ticket -> new AssignedTicketSummary(String.valueOf(ticket.getId()),
                        ticket.getClassroom().getCode(), ticket.getCategory(), ticket.getStatus().name()))
                .toList();
    }

    private User requireManageableUser(ClassFixUserPrincipal principal, Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "user_not_found"));
        if (principal.isMaintenanceCoordinator() && user.isMaintenanceCoordinator()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
        requireAllowedWorkerChange(principal, user.getRole(), null);
        return user;
    }

    private void requireAllowedWorkerChange(
            ClassFixUserPrincipal principal, UserRole role, Boolean maintenanceCoordinator) {
        if (principal.isMaintenanceCoordinator()
                && ((role != null && role != UserRole.MAINTENANCE_WORKER) || maintenanceCoordinator != null)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
    }

    private void updateWorkerProfile(User user, String profession, String employeeId,
            String contactNumber, String maintenanceUnit, WorkerAvailability availability) {
        if (profession != null) user.setProfession(profession.isBlank() ? null : profession.trim());
        if (employeeId != null) user.setEmployeeId(employeeId.isBlank() ? null : employeeId.trim());
        if (contactNumber != null) user.setContactNumber(contactNumber.isBlank() ? null : contactNumber.trim());
        if (maintenanceUnit != null) user.setMaintenanceUnit(maintenanceUnit.isBlank() ? null : maintenanceUnit.trim());
        if (availability != null) user.setWorkerAvailability(availability);
    }

    private UserDetailResponse toDetailResponse(User user) {
        List<String> classroomCodes = List.of();
        long activeTickets = 0;

        if (user.getRole() == UserRole.CR) {
            classroomCodes = crClassroomAssignmentRepository.findWithClassroomByUserId(user.getId()).stream()
                    .map(a -> a.getClassroom().getCode())
                    .sorted()
                    .toList();
        } else if (user.getRole() == UserRole.MAINTENANCE_WORKER) {
            activeTickets = ticketRepository.findAllActiveAssignedByWorkerId(user.getId()).size();
        }

        return new UserDetailResponse(
                String.valueOf(user.getId()),
                user.getDisplayName(),
                user.getEmail(),
                user.getRole().name(),
                user.getStatus().name(),
                classroomCodes,
                activeTickets,
                user.getCreatedAt() != null ? user.getCreatedAt().toString() : null,
                user.getProfession(),
                user.getEmployeeId(),
                user.getContactNumber(),
                user.getMaintenanceUnit(),
                user.getRole() != UserRole.MAINTENANCE_WORKER ? null
                        : user.getWorkerAvailability() == null ? WorkerAvailability.AVAILABLE.name()
                        : user.getWorkerAvailability().name(),
                user.isMaintenanceCoordinator());
    }
}
