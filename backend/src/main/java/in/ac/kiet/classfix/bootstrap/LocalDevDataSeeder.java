package in.ac.kiet.classfix.bootstrap;

import in.ac.kiet.classfix.domain.ClassroomAssignment;
import in.ac.kiet.classfix.domain.CrClassroomAssignment;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.ClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.service.AuthenticationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Order(100)
public class LocalDevDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(LocalDevDataSeeder.class);

    private final boolean enabled;
    private final String password;
    private final UserRepository userRepository;
    private final ClassroomAssignmentRepository classroomAssignmentRepository;
    private final CrClassroomAssignmentRepository crClassroomAssignmentRepository;
    private final PasswordEncoder passwordEncoder;

    public LocalDevDataSeeder(
            @Value("${classfix.dev.seed-users:false}") boolean enabled,
            @Value("${classfix.dev.seed-password:}") String password,
            UserRepository userRepository,
            ClassroomAssignmentRepository classroomAssignmentRepository,
            CrClassroomAssignmentRepository crClassroomAssignmentRepository,
            PasswordEncoder passwordEncoder) {
        this.enabled = enabled;
        this.password = password;
        this.userRepository = userRepository;
        this.classroomAssignmentRepository = classroomAssignmentRepository;
        this.crClassroomAssignmentRepository = crClassroomAssignmentRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!enabled) {
            return;
        }
        if (password == null || password.isBlank() || password.length() < 12) {
            log.warn("classfix.dev.seed-users is true but CLASSFIX_DEV_SEED_PASSWORD is missing or shorter than 12");
            return;
        }
        for (ClassroomAssignment mapping :
                classroomAssignmentRepository.findCurrentByProgramAndYear("MCA", "First Year")) {
            String section = mapping.getSection().getName();
            String email = "cr." + section.toLowerCase() + "@classfix.local";
            User cr = ensureUser(email, "CR Section " + section, UserRole.CR);
            if (!crClassroomAssignmentRepository.existsByUser_IdAndClassroom_Id(
                    cr.getId(), mapping.getClassroom().getId())) {
                CrClassroomAssignment assignment = new CrClassroomAssignment();
                assignment.setUser(cr);
                assignment.setClassroom(mapping.getClassroom());
                crClassroomAssignmentRepository.save(assignment);
            }
        }
        ensureUser("worker@classfix.local", "Maintenance Worker", UserRole.MAINTENANCE_WORKER);
        log.info("Local development users seeded (*@classfix.local). Not for production.");
    }

    private User ensureUser(String email, String displayName, UserRole role) {
        return userRepository
                .findByEmailIgnoreCase(email)
                .orElseGet(() -> {
                    User user = new User();
                    user.setEmail(AuthenticationService.normalizeEmail(email));
                    user.setDisplayName(displayName);
                    user.setRole(role);
                    user.setStatus(UserStatus.ACTIVE);
                    user.setPasswordHash(passwordEncoder.encode(password));
                    return userRepository.save(user);
                });
    }
}
