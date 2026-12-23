package in.ac.kiet.classfix;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import in.ac.kiet.classfix.bootstrap.LocalDevDataSeeder;
import in.ac.kiet.classfix.domain.Asset;
import in.ac.kiet.classfix.domain.AssetStatus;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.ClassroomAssignment;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketChannel;
import in.ac.kiet.classfix.domain.TicketPriority;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.domain.WorkerAvailability;
import in.ac.kiet.classfix.repository.AssetRepository;
import in.ac.kiet.classfix.repository.ClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.ClassroomRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import java.time.LocalDate;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("local")
@Transactional
class SchemaMigrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ClassroomRepository classroomRepository;

    @Autowired
    private ClassroomAssignmentRepository classroomAssignmentRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TicketRepository ticketRepository;

    @Autowired
    private AssetRepository assetRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private LocalDevDataSeeder localDevDataSeeder;

    @Test
    void demoWorkerProfilesCoverAssetTradesAndPreserveExistingEdits() {
        var demoWorkers = userRepository.findAll().stream()
                .filter(user -> user.getEmail().startsWith("worker."))
                .toList();

        assertThat(demoWorkers).hasSize(10)
                .allSatisfy(worker -> {
                    assertThat(worker.getRole()).isEqualTo(UserRole.MAINTENANCE_WORKER);
                    assertThat(worker.getStatus()).isEqualTo(UserStatus.ACTIVE);
                    assertThat(worker.getEmployeeId()).startsWith("DEMO-MW-");
                    assertThat(worker.getContactNumber()).startsWith("202-555-01");
                    assertThat(worker.getMaintenanceUnit()).isNotBlank();
                });
        assertThat(demoWorkers).extracting(User::getProfession).contains(
                "Electrician", "AC / HVAC Technician", "Smart Board Technician", "Projector Technician",
                "Carpenter", "Furniture Repair Technician", "IT / Network Technician", "Plumber",
                "General Maintenance Worker");
        assertThat(demoWorkers).extracting(User::getWorkerAvailability).contains(
                WorkerAvailability.AVAILABLE, WorkerAvailability.BUSY, WorkerAvailability.UNAVAILABLE);

        User electrician = userRepository.findByEmailIgnoreCase("worker.electrical@classfix.local").orElseThrow();
        electrician.setWorkerAvailability(WorkerAvailability.BUSY);
        long accountCount = userRepository.count();
        localDevDataSeeder.run(new DefaultApplicationArguments());
        assertThat(userRepository.count()).isEqualTo(accountCount);
        assertThat(userRepository.findByEmailIgnoreCase(electrician.getEmail()).orElseThrow().getWorkerAvailability())
                .isEqualTo(WorkerAvailability.BUSY);
    }

    @Test
    void flywayCreatesSchemaMetaTable() {
        Integer count = jdbcTemplate.queryForObject("select count(*) from classfix_schema_meta", Integer.class);
        assertThat(count).isZero();
    }

    @Test
    void rolesCatalogMatchesUserRoles() {
        Integer count = jdbcTemplate.queryForObject("select count(*) from roles", Integer.class);
        assertThat(count).isEqualTo(3);
    }

    @Test
    void seedMapsMcaFirstYearSectionsToClassrooms() {
        var rows = jdbcTemplate.queryForList(
                """
                select s.name as section_name, c.code as classroom_code
                from classroom_assignments a
                join sections s on s.id = a.section_id
                join programs p on p.id = s.program_id
                join classrooms c on c.id = a.classroom_id
                where p.code = 'MCA' and s.year_label = 'First Year' and a.effective_to is null
                order by s.name
                """);
        assertThat(rows)
                .extracting(row -> Map.entry(String.valueOf(row.get("section_name")), String.valueOf(row.get("classroom_code"))))
                .containsExactly(
                        Map.entry("A", "205"),
                        Map.entry("B", "206"),
                        Map.entry("C", "207"),
                        Map.entry("D", "208"),
                        Map.entry("E", "209"));
    }

    @Test
    void classroomCodeIsUnique() {
        Classroom duplicate = new Classroom();
        duplicate.setCode("205");
        duplicate.setLabel("Duplicate");
        duplicate.setActive(true);
        assertThatThrownBy(() -> classroomRepository.saveAndFlush(duplicate))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void mappingChangeIsDataNotCode() {
        ClassroomAssignment current = classroomAssignmentRepository.findCurrentByProgramAndYear("MCA", "First Year")
                .stream()
                .filter(row -> "A".equals(row.getSection().getName()))
                .findFirst()
                .orElseThrow();
        Classroom other = classroomRepository.findByCode("209").orElseThrow();
        current.setEffectiveTo(LocalDate.now().minusDays(1));
        classroomAssignmentRepository.saveAndFlush(current);

        ClassroomAssignment next = new ClassroomAssignment();
        next.setSection(current.getSection());
        next.setClassroom(other);
        next.setEffectiveFrom(LocalDate.now());
        classroomAssignmentRepository.saveAndFlush(next);

        String code = jdbcTemplate.queryForObject(
                """
                select c.code from classroom_assignments a
                join sections s on s.id = a.section_id
                join classrooms c on c.id = a.classroom_id
                where s.name = 'A' and a.effective_to is null
                """,
                String.class);
        assertThat(code).isEqualTo("209");
    }

    @Test
    void cannotDeleteReporterWithTicketHistory() {
        User reporter = saveUser("reporter-history@classfix.local");
        Classroom classroom = classroomRepository.findByCode("205").orElseThrow();
        Ticket ticket = new Ticket();
        ticket.setClassroom(classroom);
        ticket.setReporter(reporter);
        ticket.setCategory("FURNITURE");
        ticket.setPriority(TicketPriority.MEDIUM);
        ticket.setChannel(TicketChannel.STANDARD);
        ticket.setStatus(TicketStatus.OPEN);
        ticket.setDescription("Broken chair");
        ticketRepository.saveAndFlush(ticket);

        assertThatThrownBy(() -> jdbcTemplate.update("delete from users where id = ?", reporter.getId()))
                .hasStackTraceContaining("fk_tickets_reporter");
    }

    @Test
    void deletingAssetClearsTicketReference() {
        User reporter = saveUser("reporter-asset@classfix.local");
        Classroom classroom = classroomRepository.findByCode("205").orElseThrow();
        Asset asset = new Asset();
        asset.setClassroom(classroom);
        asset.setAssetType("PROJECTOR");
        asset.setIdentifier("P-205-1");
        asset.setStatus(AssetStatus.ACTIVE);
        assetRepository.saveAndFlush(asset);

        Ticket ticket = new Ticket();
        ticket.setClassroom(classroom);
        ticket.setReporter(reporter);
        ticket.setAsset(asset);
        ticket.setCategory("PROJECTOR");
        ticket.setPriority(TicketPriority.HIGH);
        ticket.setChannel(TicketChannel.QUICKFIX);
        ticket.setStatus(TicketStatus.OPEN);
        ticket.setDescription("No image");
        ticketRepository.saveAndFlush(ticket);

        jdbcTemplate.update("delete from assets where id = ?", asset.getId());
        Long remainingAsset = jdbcTemplate.queryForObject(
                "select asset_id from tickets where id = ?", Long.class, ticket.getId());
        assertThat(remainingAsset).isNull();
        Integer tickets = jdbcTemplate.queryForObject(
                "select count(*) from tickets where id = ?", Integer.class, ticket.getId());
        assertThat(tickets).isEqualTo(1);
    }

    private User saveUser(String email) {
        User user = new User();
        user.setEmail(email);
        user.setDisplayName("Fixture User");
        user.setRole(UserRole.CR);
        user.setStatus(UserStatus.ACTIVE);
        user.setPasswordHash(passwordEncoder.encode("ClassFixDevOnly1"));
        return userRepository.saveAndFlush(user);
    }
}
