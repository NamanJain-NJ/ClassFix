package in.ac.kiet.classfix.bootstrap;

import in.ac.kiet.classfix.domain.ClassroomAssignment;
import in.ac.kiet.classfix.domain.CrClassroomAssignment;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.domain.WorkerAvailability;
import in.ac.kiet.classfix.repository.ClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.service.AuthenticationService;
import java.util.List;
import java.util.Locale;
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

    private static final List<DemoWorker> DEMO_WORKERS = List.of(
            new DemoWorker(1, "electrical", "Aarav Mehta", "Electrician",
                    "Electrical Maintenance", WorkerAvailability.AVAILABLE),
            new DemoWorker(2, "hvac", "Neha Rao", "AC / HVAC Technician",
                    "HVAC Maintenance", WorkerAvailability.AVAILABLE),
            new DemoWorker(3, "smart-board", "Kabir Joshi", "Smart Board Technician",
                    "Classroom AV", WorkerAvailability.BUSY),
            new DemoWorker(4, "projector", "Anika Sen", "Projector Technician",
                    "Classroom AV", WorkerAvailability.AVAILABLE),
            new DemoWorker(5, "carpentry", "Rohan Das", "Carpenter",
                    "Furniture & Fixtures", WorkerAvailability.AVAILABLE),
            new DemoWorker(6, "furniture", "Isha Kapoor", "Furniture Repair Technician",
                    "Furniture & Fixtures", WorkerAvailability.BUSY),
            new DemoWorker(7, "network", "Dev Patel", "IT / Network Technician",
                    "Campus IT", WorkerAvailability.AVAILABLE),
            new DemoWorker(8, "plumbing", "Mira Shah", "Plumber",
                    "Facilities Maintenance", WorkerAvailability.AVAILABLE),
            new DemoWorker(9, "general", "Arjun Nair", "General Maintenance Worker",
                    "Facilities Maintenance", WorkerAvailability.AVAILABLE),
            new DemoWorker(10, "projector-backup", "Tara Bose", "Projector Technician",
                    "Classroom AV", WorkerAvailability.UNAVAILABLE)
    );

    private record DemoWorker(int number, String specialty, String name, String profession,
            String unit, WorkerAvailability availability) {}

    private final boolean enabled;
    private final boolean seedCoordinator;
    private final String password;
    private final UserRepository userRepository;
    private final ClassroomAssignmentRepository classroomAssignmentRepository;
    private final CrClassroomAssignmentRepository crClassroomAssignmentRepository;
    private final PasswordEncoder passwordEncoder;

    public LocalDevDataSeeder(
            @Value("${classfix.dev.seed-users:false}") boolean enabled,
            @Value("${classfix.dev.seed-coordinator:false}") boolean seedCoordinator,
            @Value("${classfix.dev.seed-password:}") String password,
            UserRepository userRepository,
            ClassroomAssignmentRepository classroomAssignmentRepository,
            CrClassroomAssignmentRepository crClassroomAssignmentRepository,
            PasswordEncoder passwordEncoder) {
        this.enabled = enabled;
        this.seedCoordinator = seedCoordinator;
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
        if (seedCoordinator) {
            seedCoordinator();
        } else {
            ensureUser("worker@classfix.local", "Maintenance Worker", UserRole.MAINTENANCE_WORKER);
        }
        for (DemoWorker worker : DEMO_WORKERS) {
            seedWorker(worker);
        }
        log.info("Local development users seeded (*@classfix.local). Not for production.");
    }

    private void seedCoordinator() {
        String email = "maintenance.coordinator@classfix.local";
        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            return;
        }

        User coordinator = userRepository.findByEmailIgnoreCase("worker@classfix.local")
                .filter(user -> user.getRole() == UserRole.MAINTENANCE_WORKER && user.isMaintenanceCoordinator())
                .orElseGet(() -> newUser(email, "Maintenance Coordinator", UserRole.MAINTENANCE_WORKER));
        coordinator.setEmail(email);
        coordinator.setMaintenanceCoordinator(true);
        coordinator.setWorkerAvailability(WorkerAvailability.UNAVAILABLE);
        userRepository.save(coordinator);
    }

    private void seedWorker(DemoWorker demo) {
        String email = "worker." + demo.specialty() + "@classfix.local";
        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            return;
        }

        User user = newUser(email, demo.name(), UserRole.MAINTENANCE_WORKER);
        user.setProfession(demo.profession());
        String suffix = String.format(Locale.ROOT, "%02d", demo.number());
        user.setEmployeeId("DEMO-MW-" + suffix);
        user.setContactNumber("202-555-01" + suffix);
        user.setMaintenanceUnit(demo.unit());
        user.setWorkerAvailability(demo.availability());
        userRepository.save(user);
    }

    private User ensureUser(String email, String displayName, UserRole role) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseGet(() -> userRepository.save(newUser(email, displayName, role)));
    }

    private User newUser(String email, String displayName, UserRole role) {
        User user = new User();
        user.setEmail(AuthenticationService.normalizeEmail(email));
        user.setDisplayName(displayName);
        user.setRole(role);
        user.setStatus(UserStatus.ACTIVE);
        user.setPasswordHash(passwordEncoder.encode(password));
        return user;
    }
}
