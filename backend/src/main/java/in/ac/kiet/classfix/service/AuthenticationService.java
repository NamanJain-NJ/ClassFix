package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.web.dto.MeResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.util.List;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthenticationService {

    private final AuthenticationManager authenticationManager;
    private final CrClassroomAssignmentRepository crClassroomAssignmentRepository;
    private final TicketLifecycleService ticketLifecycleService;
    private final SecurityContextRepository securityContextRepository = new HttpSessionSecurityContextRepository();

    public AuthenticationService(
            AuthenticationManager authenticationManager,
            CrClassroomAssignmentRepository crClassroomAssignmentRepository,
            TicketLifecycleService ticketLifecycleService) {
        this.authenticationManager = authenticationManager;
        this.crClassroomAssignmentRepository = crClassroomAssignmentRepository;
        this.ticketLifecycleService = ticketLifecycleService;
    }

    public MeResponse login(String email, String password, HttpServletRequest request, HttpServletResponse response) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizeEmail(email), password));
        HttpSession existing = request.getSession(false);
        if (existing != null) {
            existing.invalidate();
        }
        request.getSession(true);
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, request, response);
        return toMe((ClassFixUserPrincipal) authentication.getPrincipal());
    }

    public void logout(HttpServletRequest request, HttpServletResponse response) {
        SecurityContextHolder.clearContext();
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        securityContextRepository.saveContext(SecurityContextHolder.createEmptyContext(), request, response);
    }

    @Transactional(readOnly = true)
    public MeResponse toMe(ClassFixUserPrincipal principal) {
        return toMe(principal.getId(), principal.getDisplayName(), principal.getUsername(),
                principal.getRole().name(), principal.isMaintenanceCoordinator());
    }

    @Transactional(readOnly = true)
    public MeResponse toMe(User user) {
        return toMe(user.getId(), user.getDisplayName(), user.getEmail(), user.getRole().name(), user.canDispatchMaintenance());
    }

    private MeResponse toMe(Long userId, String displayName, String email, String role, boolean maintenanceCoordinator) {
        List<String> classroomIds = crClassroomAssignmentRepository.findClassroomIdsByUserId(userId).stream()
                .map(String::valueOf)
                .toList();
        boolean maintenanceDispatchActive = UserRole.MAINTENANCE_WORKER.name().equals(role)
                && (maintenanceCoordinator || ticketLifecycleService.hasActiveCoordinators());
        return new MeResponse(String.valueOf(userId), displayName, email, role, classroomIds,
                maintenanceCoordinator, maintenanceDispatchActive);
    }

    public static String normalizeEmail(String email) {
        return email.trim().toLowerCase();
    }
}
