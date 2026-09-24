package in.ac.kiet.classfix.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ac.kiet.classfix.domain.AuditLog;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.CrClassroomAssignment;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketChannel;
import in.ac.kiet.classfix.domain.TicketEvent;
import in.ac.kiet.classfix.domain.TicketPriority;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.AuditLogRepository;
import in.ac.kiet.classfix.repository.ClassroomRepository;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.TicketAssignmentRepository;
import in.ac.kiet.classfix.repository.TicketEventRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.web.dto.TicketTransitionRequest;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
@Transactional
class TicketLifecycleSecurityTest {

    private static final String PASSWORD = "correct-horse-battery";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ClassroomRepository classroomRepository;

    @Autowired
    private CrClassroomAssignmentRepository crClassroomAssignmentRepository;

    @Autowired
    private TicketRepository ticketRepository;

    @Autowired
    private TicketEventRepository ticketEventRepository;

    @Autowired
    private TicketAssignmentRepository ticketAssignmentRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User cr;
    private User otherCr;
    private User worker1;
    private User worker2;
    private User admin;
    private Classroom room205;

    @BeforeEach
    void setUp() {
        cr = saveUser("lc-cr@test.local", "CR One", UserRole.CR);
        otherCr = saveUser("lc-other-cr@test.local", "CR Two", UserRole.CR);
        worker1 = saveUser("lc-worker1@test.local", "Worker One", UserRole.MAINTENANCE_WORKER);
        worker2 = saveUser("lc-worker2@test.local", "Worker Two", UserRole.MAINTENANCE_WORKER);
        admin = saveUser("lc-admin@test.local", "Admin Supervisor", UserRole.ADMIN);

        room205 = classroomRepository.findByCode("205").orElseThrow();
        assignCr(cr, room205);
    }

    @Test
    void unauthenticatedUserCannotTransitionTicket() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.SUBMITTED);
        TicketTransitionRequest req = new TicketTransitionRequest(TicketStatus.UNDER_REVIEW);

        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void crCanCancelOwnSubmittedTicket() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.SUBMITTED);
        TicketTransitionRequest req = new TicketTransitionRequest(TicketStatus.CANCELLED, "No longer needed");

        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-cr@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        Ticket updated = ticketRepository.findById(ticket.getId()).orElseThrow();
        assertThat(updated.getStatus()).isEqualTo(TicketStatus.CANCELLED);
    }

    @Test
    void crCannotCancelAssignedOrInProgressTicket() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.IN_PROGRESS);
        TicketTransitionRequest req = new TicketTransitionRequest(TicketStatus.CANCELLED);

        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-cr@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isConflict());
    }

    @Test
    void crCannotPerformWorkerOrAdminTransitions() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.SUBMITTED);
        TicketTransitionRequest req = new TicketTransitionRequest(TicketStatus.IN_PROGRESS);

        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-cr@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanMoveSubmittedToUnderReviewAndApproved() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.SUBMITTED);

        // SUBMITTED -> UNDER_REVIEW
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-admin@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.UNDER_REVIEW))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UNDER_REVIEW"));

        // UNDER_REVIEW -> APPROVED
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-admin@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.APPROVED))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));
    }

    @Test
    void adminCanAssignTicketToWorker() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.APPROVED);
        TicketTransitionRequest req = new TicketTransitionRequest(
                TicketStatus.ASSIGNED, "Assigning to senior technician", String.valueOf(worker1.getId()));

        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-admin@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ASSIGNED"))
                .andExpect(jsonPath("$.assignedWorkerName").value("Worker One"));

        assertThat(ticketAssignmentRepository.existsByTicket_IdAndWorker_IdAndEndedAtIsNull(ticket.getId(), worker1.getId())).isTrue();
    }

    @Test
    void adminAssignWithNonWorkerUserFails() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.APPROVED);
        // Attempting to assign CR user instead of MAINTENANCE_WORKER
        TicketTransitionRequest req = new TicketTransitionRequest(
                TicketStatus.ASSIGNED, "Invalid assignment", String.valueOf(cr.getId()));

        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-admin@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void assignedWorkerCanStartWork() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.ASSIGNED);
        assignWorker(ticket, worker1);

        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker1@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.IN_PROGRESS))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));
    }

    @Test
    void unassignedWorkerCannotManipulateTicket() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.ASSIGNED);
        assignWorker(ticket, worker1);

        // worker2 is not assigned to this ticket
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker2@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.IN_PROGRESS))))
                .andExpect(status().isForbidden());
    }

    @Test
    void workerCanPutOnHoldForPartsWithMandatoryNote() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.IN_PROGRESS);
        assignWorker(ticket, worker1);

        // Missing note fails
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker1@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.AWAITING_PARTS, ""))))
                .andExpect(status().isBadRequest());

        // With note succeeds
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker1@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.AWAITING_PARTS, "Need 2x 25A fuses"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("AWAITING_PARTS"));
    }

    @Test
    void workerCanResumeFromAwaitingPartsToInProgress() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.AWAITING_PARTS);
        assignWorker(ticket, worker1);

        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker1@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.IN_PROGRESS, "Parts arrived, resuming"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));
    }

    @Test
    void workerCanResolveWithMandatoryResolutionNote() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.IN_PROGRESS);
        assignWorker(ticket, worker1);

        // Missing resolution note fails
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker1@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.RESOLVED, ""))))
                .andExpect(status().isBadRequest());

        // Valid note succeeds
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker1@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.RESOLVED, "Replaced capacitor and fan belt"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"));
    }

    @Test
    void workerCannotVerifyOwnWork() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.RESOLVED);
        assignWorker(ticket, worker1);

        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker1@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.VERIFIED))))
                .andExpect(status().isForbidden());
    }

    @Test
    void crCanVerifyResolvedTicket() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.RESOLVED);

        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-cr@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.VERIFIED, "Confirmed working in lecture"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VERIFIED"));
    }

    @Test
    void crCanReopenResolvedTicketWithMandatoryNote() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.RESOLVED);

        // Missing note fails
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-cr@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.REOPENED, ""))))
                .andExpect(status().isBadRequest());

        // With explanation succeeds
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-cr@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.REOPENED, "Still producing loud rattle noise"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REOPENED"));
    }

    @Test
    void workerCanEscalateWithMandatoryNote() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.IN_PROGRESS);
        assignWorker(ticket, worker1);

        // Missing note fails
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker1@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.ESCALATED, ""))))
                .andExpect(status().isBadRequest());

        // With note succeeds
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker1@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.ESCALATED, "Requires OEM compressor replacement"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ESCALATED"));
    }

    @Test
    void adminCanRejectTicketWithMandatoryNote() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.SUBMITTED);

        // Missing note fails
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-admin@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.REJECTED, ""))))
                .andExpect(status().isBadRequest());

        // With note succeeds
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-admin@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.REJECTED, "Duplicate of existing work order #402"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));
    }

    @Test
    void arbitraryStatusJumpFails() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.SUBMITTED);

        // Direct leap from SUBMITTED to RESOLVED is invalid
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-admin@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.RESOLVED))))
                .andExpect(status().isConflict());
    }

    @Test
    void ticketHistoryAndAuditLogRecordedOnTransitions() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.SUBMITTED);

        // Admin rejects ticket
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-admin@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.REJECTED, "Not an issue"))))
                .andExpect(status().isOk());

        // Verify TicketEvent
        List<TicketEvent> events = ticketEventRepository.findByTicket_IdOrderByCreatedAtAsc(ticket.getId());
        assertThat(events).isNotEmpty();
        TicketEvent lastEvent = events.get(events.size() - 1);
        assertThat(lastEvent.getFromStatus()).isEqualTo(TicketStatus.SUBMITTED);
        assertThat(lastEvent.getToStatus()).isEqualTo(TicketStatus.REJECTED);
        assertThat(lastEvent.getActor().getId()).isEqualTo(admin.getId());
        assertThat(lastEvent.getNote()).isEqualTo("Not an issue");

        // Verify AuditLog
        List<AuditLog> auditLogs = auditLogRepository.findByEntityTypeAndEntityId("TICKET", String.valueOf(ticket.getId()));
        assertThat(auditLogs).isNotEmpty();
        AuditLog audit = auditLogs.get(auditLogs.size() - 1);
        assertThat(audit.getAction()).isEqualTo("TICKET_REJECTED");
        assertThat(audit.getActor().getId()).isEqualTo(admin.getId());
    }

    @Test
    void allowedTransitionsEndpointReturnsCorrectOptionsPerRole() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.ASSIGNED);
        assignWorker(ticket, worker1);

        // Worker sees IN_PROGRESS and ESCALATED
        mockMvc.perform(get("/api/tickets/" + ticket.getId() + "/allowed-transitions")
                        .session(login("lc-worker1@test.local")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].targetStatus", hasItem("IN_PROGRESS")))
                .andExpect(jsonPath("$[*].targetStatus", hasItem("ESCALATED")));

        // CR sees no direct execution transitions on ASSIGNED
        mockMvc.perform(get("/api/tickets/" + ticket.getId() + "/allowed-transitions")
                        .session(login("lc-cr@test.local")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        // Admin sees management options
        mockMvc.perform(get("/api/tickets/" + ticket.getId() + "/allowed-transitions")
                        .session(login("lc-admin@test.local")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].targetStatus", hasItem("IN_PROGRESS")))
                .andExpect(jsonPath("$[*].targetStatus", hasItem("ASSIGNED")))
                .andExpect(jsonPath("$[*].targetStatus", hasItem("CANCELLED")));
    }

    private User saveUser(String email, String displayName, UserRole role) {
        User user = new User();
        user.setEmail(email);
        user.setDisplayName(displayName);
        user.setRole(role);
        user.setStatus(UserStatus.ACTIVE);
        user.setPasswordHash(passwordEncoder.encode(PASSWORD));
        return userRepository.save(user);
    }

    private void assignCr(User user, Classroom classroom) {
        CrClassroomAssignment assignment = new CrClassroomAssignment();
        assignment.setUser(user);
        assignment.setClassroom(classroom);
        crClassroomAssignmentRepository.save(assignment);
    }

    private void assignWorker(Ticket ticket, User workerUser) {
        in.ac.kiet.classfix.domain.TicketAssignment assignment = new in.ac.kiet.classfix.domain.TicketAssignment();
        assignment.setTicket(ticket);
        assignment.setWorker(workerUser);
        assignment.setAssignedBy(admin);
        assignment.setAssignedAt(java.time.Instant.now());
        ticketAssignmentRepository.save(assignment);
    }

    private Ticket createTicket(User reporter, TicketStatus status) {
        Ticket ticket = new Ticket();
        ticket.setClassroom(room205);
        ticket.setReporter(reporter);
        ticket.setCategory("AC");
        ticket.setPriority(TicketPriority.HIGH);
        ticket.setChannel(TicketChannel.STANDARD);
        ticket.setStatus(status);
        ticket.setDescription("Lifecycle test ticket description");
        return ticketRepository.save(ticket);
    }

    private MockHttpSession login(String email) throws Exception {
        return (MockHttpSession) mockMvc
                .perform(post("/api/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn()
                .getRequest()
                .getSession(false);
    }
}

