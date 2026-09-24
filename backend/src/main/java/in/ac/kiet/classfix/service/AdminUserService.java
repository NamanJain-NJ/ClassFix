package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.audit.AuditActions;
import in.ac.kiet.classfix.audit.AuditService;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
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
@PreAuthorize("hasRole('ADMIN')")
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

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public List<UserDetailResponse> listUsers(String query, String role, String status) {
        return userRepository.findAll().stream()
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

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public UserDetailResponse getUser(Long userId) {
        User user = userRepository
                .findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "user_not_found"));
        return toDetailResponse(user);
    }

    @Transactional
    public UserDetailResponse createUser(
            ClassFixUserPrincipal principal, CreateUserRequest request, String ipAddress) {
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
        userRepository.save(user);

        Long actorId = principal != null ? principal.getId() : null;
        auditService.record(actorId, AuditActions.USER_CREATED, "USER", String.valueOf(user.getId()), ipAddress);

        return toDetailResponse(user);
    }

    @Transactional
    public UserDetailResponse updateUser(
            ClassFixUserPrincipal principal, Long userId, UpdateUserRequest request, String ipAddress) {
        User user = userRepository
                .findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "user_not_found"));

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
        userRepository.save(user);

        Long actorId = principal != null ? principal.getId() : null;
        auditService.record(actorId, AuditActions.USER_UPDATED, "USER", String.valueOf(user.getId()), ipAddress);

        return toDetailResponse(user);
    }

    @Transactional
    public UserDetailResponse updateStatus(
            ClassFixUserPrincipal principal, Long userId, UserStatus status, String ipAddress) {
        User user = userRepository
                .findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "user_not_found"));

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
        User user = userRepository
                .findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "user_not_found"));

        if (request.newPassword() == null || request.newPassword().length() < 8) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "password_too_short");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        Long actorId = principal != null ? principal.getId() : null;
        auditService.record(actorId, AuditActions.USER_PASSWORD_RESET, "USER", String.valueOf(user.getId()), ipAddress);

        return toDetailResponse(user);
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
            activeTickets = ticketRepository.findActiveByWorkerId(user.getId()).size();
        }

        return new UserDetailResponse(
                String.valueOf(user.getId()),
                user.getDisplayName(),
                user.getEmail(),
                user.getRole().name(),
                user.getStatus().name(),
                classroomCodes,
                activeTickets,
                user.getCreatedAt() != null ? user.getCreatedAt().toString() : null);
    }
}
