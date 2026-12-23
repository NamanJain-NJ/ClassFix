package in.ac.kiet.classfix.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ac.kiet.classfix.domain.AuditLog;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.CrClassroomAssignment;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketAssignment;
import in.ac.kiet.classfix.domain.TicketChannel;
import in.ac.kiet.classfix.domain.TicketEvent;
import in.ac.kiet.classfix.domain.TicketPriority;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.domain.WorkerAvailability;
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
    void adminCannotReviewOrAssignEvenWithoutAnActiveCoordinator() throws Exception {
        Ticket ticket = createTicket(cr, TicketStatus.SUBMITTED);
        MockHttpSession session = login(admin.getEmail());
        for (TicketStatus target : List.of(TicketStatus.UNDER_REVIEW, TicketStatus.APPROVED, TicketStatus.ASSIGNED)) {
            mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                            .session(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(new TicketTransitionRequest(
                                    target, null, worker1.getId().toString()))))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void workerDirectoryUsesExistingAccountsAndRequiresAdmin() throws Exception {
        MockHttpSession adminSession = login(admin.getEmail());
        MockHttpSession crSession = login(cr.getEmail());
        mockMvc.perform(get("/api/admin/users?role=MAINTENANCE_WORKER").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(worker1.getId().toString())));
        String profile = """
                {"email":"new-worker@test.local","displayName":"New Technician","role":"MAINTENANCE_WORKER",
                 "password":"test-password-123","profession":"Plumber","employeeId":"STAFF-21",
                 "contactNumber":"555-0100","workerAvailability":"BUSY"}
                """;
        mockMvc.perform(post("/api/admin/users").with(csrf()).session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON).content(profile))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.profession").value("Plumber"))
                .andExpect(jsonPath("$.workerAvailability").value("BUSY"));
        mockMvc.perform(post("/api/admin/users").with(csrf()).session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON).content(profile))
                .andExpect(status().isConflict());

        Long id = userRepository.findByEmailIgnoreCase("new-worker@test.local").orElseThrow().getId();
        String update = "{\"profession\":\"Water Systems Technician\"}";
        mockMvc.perform(patch("/api/admin/users/" + id).with(csrf()).session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON).content(update))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id.toString()))
                .andExpect(jsonPath("$.profession").value("Water Systems Technician"))
                .andExpect(jsonPath("$.contactNumber").value("555-0100"));
        mockMvc.perform(patch("/api/admin/users/" + id).with(csrf()).session(crSession)
                        .contentType(MediaType.APPLICATION_JSON).content(update))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/users/" + id).session(crSession))
                .andExpect(status().isForbidden());
    }

    @Test
    void assignmentRefreshesAllRolesAndPreservesHistory() throws Exception {
        User coordinator = saveUser("lc-coordinator@test.local", "Coordinator", UserRole.MAINTENANCE_WORKER);
        coordinator.setMaintenanceCoordinator(true);
        worker1.setProfession("AC / HVAC Technician");
        worker1.setContactNumber("555-0101");
        worker1.setEmployeeId("STAFF-22");
        worker2.setProfession("Electrician");
        Ticket ticket = createTicket(cr, TicketStatus.APPROVED);
        String path = "/api/tickets/" + ticket.getId();
        MockHttpSession adminSession = login(admin.getEmail());
        MockHttpSession crSession = login(cr.getEmail());
        MockHttpSession coordinatorSession = login(coordinator.getEmail());
        MockHttpSession firstWorkerSession = login(worker1.getEmail());
        MockHttpSession secondWorkerSession = login(worker2.getEmail());
        String firstAssignment = objectMapper.writeValueAsString(
                new TicketTransitionRequest(TicketStatus.ASSIGNED, null, worker1.getId().toString()));
        String secondAssignment = objectMapper.writeValueAsString(
                new TicketTransitionRequest(TicketStatus.ASSIGNED, null, worker2.getId().toString()));

        mockMvc.perform(get(path).session(crSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedWorker").isEmpty());
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(crSession)
                        .contentType(MediaType.APPLICATION_JSON).content(firstAssignment))
                .andExpect(status().isForbidden());
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(coordinatorSession)
                        .contentType(MediaType.APPLICATION_JSON).content(firstAssignment))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedWorker.profession").value("AC / HVAC Technician"));

        mockMvc.perform(get(path).session(crSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedWorker.name").value("Worker One"))
                .andExpect(jsonPath("$.assignedWorker.profession").value("AC / HVAC Technician"))
                .andExpect(jsonPath("$.assignedWorker.assignedAt").isNotEmpty())
                .andExpect(jsonPath("$.assignedWorker.email").doesNotExist())
                .andExpect(jsonPath("$.assignedWorker.contactNumber").doesNotExist())
                .andExpect(jsonPath("$.assignedWorker.employeeId").doesNotExist());
        mockMvc.perform(get("/api/worker/dashboard").session(firstWorkerSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profession").value("AC / HVAC Technician"))
                .andExpect(jsonPath("$.assignedTickets[*].id", hasItem(ticket.getId().toString())));
        mockMvc.perform(get("/api/admin/users/" + worker1.getId() + "/assigned-tickets").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(ticket.getId().toString())));

        worker2.setWorkerAvailability(WorkerAvailability.UNAVAILABLE);
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(coordinatorSession)
                        .contentType(MediaType.APPLICATION_JSON).content(secondAssignment))
                .andExpect(status().isBadRequest());
        worker2.setWorkerAvailability(WorkerAvailability.BUSY);
        mockMvc.perform(patch("/api/admin/users/" + worker2.getId() + "/status").with(csrf()).session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"DISABLED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(coordinatorSession)
                        .contentType(MediaType.APPLICATION_JSON).content(secondAssignment))
                .andExpect(status().isBadRequest());
        mockMvc.perform(patch("/api/admin/users/" + worker2.getId() + "/status").with(csrf()).session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(coordinatorSession)
                        .contentType(MediaType.APPLICATION_JSON).content(secondAssignment))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedWorker.name").value("Worker Two"));
        mockMvc.perform(get("/api/tickets").session(crSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].assignedWorker.profession").value("Electrician"));
        mockMvc.perform(get("/api/cr/overview").session(crSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recentUpdates[0].assignedWorker.name").value("Worker Two"));
        mockMvc.perform(get("/api/worker/dashboard").session(secondWorkerSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedTickets[*].id", hasItem(ticket.getId().toString())));
        mockMvc.perform(get("/api/worker/dashboard").session(firstWorkerSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedTickets").isEmpty());
        assertThat(ticketAssignmentRepository.findByTicket_IdOrderByAssignedAtDesc(ticket.getId()))
                .hasSize(2).anyMatch(assignment -> assignment.getEndedAt() != null);

        mockMvc.perform(get("/api/notifications?unreadOnly=true").session(secondWorkerSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.type == 'TICKET_ASSIGNED')].ticketId", hasItem(ticket.getId().toString())));
        mockMvc.perform(get(path).session(secondWorkerSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedWorker.name").value("Worker Two"));
        String acceptAssignment = objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.IN_PROGRESS));
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(firstWorkerSession)
                        .contentType(MediaType.APPLICATION_JSON).content(acceptAssignment))
                .andExpect(status().isForbidden());
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(secondWorkerSession)
                        .contentType(MediaType.APPLICATION_JSON).content(acceptAssignment))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));
        mockMvc.perform(get(path).session(crSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.assignedWorker.profession").value("Electrician"));

        mockMvc.perform(get(path + "/assignment-history").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].workerName").value("Worker Two"))
                .andExpect(jsonPath("$[0].assignedBy").value(coordinator.getDisplayName()))
                .andExpect(jsonPath("$[0].endedAt").isEmpty())
                .andExpect(jsonPath("$[1].workerName").value("Worker One"))
                .andExpect(jsonPath("$[1].endedAt").isNotEmpty());
        mockMvc.perform(get(path + "/assignment-history").session(crSession))
                .andExpect(status().isForbidden());
        mockMvc.perform(get(path + "/assignment-history").session(secondWorkerSession))
                .andExpect(status().isForbidden());

        TicketAssignment latest = ticketAssignmentRepository.findByTicket_IdAndEndedAtIsNull(ticket.getId()).orElseThrow();
        latest.setEndedAt(java.time.Instant.now());
        ticket.setStatus(TicketStatus.CLOSED);
        mockMvc.perform(get(path).session(crSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedWorker.name").value("Worker Two"))
                .andExpect(jsonPath("$.assignedWorkerId").isEmpty());
    }

    @Test
    void coordinatorDispatchesCrTicketAndReceivesVerification() throws Exception {
        MockHttpSession adminSession = login(admin.getEmail());
        MockHttpSession crSession = login(cr.getEmail());
        MockHttpSession coordinatorSession = login(worker1.getEmail());
        MockHttpSession technicianSession = login(worker2.getEmail());
        String dispatcherPath = "/api/admin/users/" + worker1.getId();

        mockMvc.perform(get("/api/worker/dispatch/tickets").session(technicianSession))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch(dispatcherPath).with(csrf()).session(technicianSession)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"maintenanceCoordinator\":true}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch(dispatcherPath).with(csrf()).session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"maintenanceCoordinator\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.maintenanceCoordinator").value(true));

        String report = """
                {"classroomId":"%s","category":"AC","priority":"HIGH","description":"The AC stops cooling during class"}
                """.formatted(room205.getId());
        String created = mockMvc.perform(post("/api/tickets").with(csrf()).session(crSession)
                        .contentType(MediaType.APPLICATION_JSON).content(report))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String ticketId = objectMapper.readTree(created).get("id").asText();
        String path = "/api/tickets/" + ticketId;
        String assign = objectMapper.writeValueAsString(new TicketTransitionRequest(
                TicketStatus.ASSIGNED, null, worker2.getId().toString()));

        mockMvc.perform(get("/api/notifications?unreadOnly=true").session(coordinatorSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.type == 'TICKET_SUBMITTED')].ticketId", hasItem(ticketId)));
        mockMvc.perform(get("/api/worker/dispatch/tickets").session(coordinatorSession))
                .andExpect(status().isOk()).andExpect(jsonPath("$[*].id", hasItem(ticketId)));
        mockMvc.perform(get("/api/worker/dispatch/workers").session(coordinatorSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(worker2.getId().toString())))
                .andExpect(jsonPath("$[*].id", not(hasItem(worker1.getId().toString()))))
                .andExpect(jsonPath("$[0].email").doesNotExist())
                .andExpect(jsonPath("$[0].contactNumber").doesNotExist());
        mockMvc.perform(get("/api/admin/users?role=MAINTENANCE_WORKER").session(coordinatorSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", not(hasItem(worker1.getId().toString()))));
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(coordinatorSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(
                                TicketStatus.ASSIGNED, null, worker1.getId().toString()))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get(path).session(technicianSession)).andExpect(status().isForbidden());
        mockMvc.perform(get(path + "/allowed-transitions").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].targetStatus", not(hasItem("ASSIGNED"))));
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON).content(assign))
                .andExpect(status().isForbidden());
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.APPROVED))))
                .andExpect(status().isForbidden());
        Ticket previouslyApproved = createTicket(cr, TicketStatus.APPROVED);
        mockMvc.perform(get("/api/worker/tickets?queue=available").session(technicianSession))
                .andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(post("/api/worker/tickets/" + previouslyApproved.getId() + "/claim")
                        .with(csrf()).session(technicianSession))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get(path + "/allowed-transitions").session(coordinatorSession))
                .andExpect(status().isOk()).andExpect(jsonPath("$[*].targetStatus", hasItem("ASSIGNED")));
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(technicianSession)
                        .contentType(MediaType.APPLICATION_JSON).content(assign))
                .andExpect(status().isForbidden());
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(coordinatorSession)
                        .contentType(MediaType.APPLICATION_JSON).content(assign))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedWorker.id").value(worker2.getId().toString()));

        mockMvc.perform(get("/api/worker/dashboard").session(technicianSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedTickets[*].id", hasItem(ticketId)));
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.IN_PROGRESS))))
                .andExpect(status().isForbidden());
        for (TicketTransitionRequest request : List.of(
                new TicketTransitionRequest(TicketStatus.IN_PROGRESS),
                new TicketTransitionRequest(TicketStatus.RESOLVED, "Replaced the faulty controller"))) {
            mockMvc.perform(post(path + "/transitions").with(csrf()).session(technicianSession)
                            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(request)))
                    .andExpect(status().isOk());
        }
        mockMvc.perform(post(path + "/verify").with(csrf()).session(crSession))
                .andExpect(status().isConflict());
        mockMvc.perform(get("/api/notifications?unreadOnly=true").session(coordinatorSession))
                .andExpect(status().isOk()).andExpect(jsonPath(
                        "$[?(@.type == 'MAINTENANCE_REVIEW_REQUIRED')].ticketId", hasItem(ticketId)));
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(technicianSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(
                                TicketStatus.VERIFICATION_PENDING, "Attempting to bypass review"))))
                .andExpect(status().isForbidden());
        String approveRepair = objectMapper.writeValueAsString(new TicketTransitionRequest(
                TicketStatus.VERIFICATION_PENDING, "Checked cooling against the repair notes"));
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(coordinatorSession)
                        .contentType(MediaType.APPLICATION_JSON).content(approveRepair))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("VERIFICATION_PENDING"));
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(crSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(
                                TicketStatus.REOPENED, "Still not cooling"))))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/notifications?unreadOnly=true").session(coordinatorSession))
                .andExpect(status().isOk()).andExpect(jsonPath("$[?(@.type == 'TICKET_REOPENED')].ticketId", hasItem(ticketId)));
        for (TicketTransitionRequest request : List.of(
                new TicketTransitionRequest(TicketStatus.IN_PROGRESS),
                new TicketTransitionRequest(TicketStatus.RESOLVED, "Replaced damaged sensor"))) {
            mockMvc.perform(post(path + "/transitions").with(csrf()).session(technicianSession)
                            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(request)))
                    .andExpect(status().isOk());
        }
        for (TicketStatus target : List.of(TicketStatus.VERIFIED, TicketStatus.CLOSED)) {
            mockMvc.perform(post(path + "/transitions").with(csrf()).session(adminSession)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(new TicketTransitionRequest(target))))
                    .andExpect(status().isForbidden());
        }
        mockMvc.perform(post(path + "/transitions").with(csrf()).session(coordinatorSession)
                        .contentType(MediaType.APPLICATION_JSON).content(approveRepair))
                .andExpect(status().isOk());
        mockMvc.perform(post(path + "/verify").with(csrf()).session(crSession))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("VERIFIED"));
        mockMvc.perform(get("/api/worker/dispatch/tickets").session(coordinatorSession))
                .andExpect(status().isOk()).andExpect(jsonPath("$[?(@.id == '%s')].status".formatted(ticketId), hasItem("VERIFIED")));
        mockMvc.perform(get("/api/notifications?unreadOnly=true").session(coordinatorSession))
                .andExpect(status().isOk()).andExpect(jsonPath("$[?(@.type == 'REPAIR_VERIFIED')].ticketId", hasItem(ticketId)));
        mockMvc.perform(get(path + "/assignment-history").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].assignedBy").value(worker1.getDisplayName()))
                .andExpect(jsonPath("$[0].workerName").value(worker2.getDisplayName()));
        mockMvc.perform(get(path).session(adminSession))
                .andExpect(status().isOk()).andExpect(jsonPath("$.events[*].toStatus", hasItem("VERIFIED")));

        mockMvc.perform(patch(dispatcherPath).with(csrf()).session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"maintenanceCoordinator\":false}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/worker/dispatch/tickets").session(coordinatorSession))
                .andExpect(status().isForbidden());
    }

    @Test
    void coordinatorAssignWithNonWorkerUserFails() throws Exception {
        worker1.setMaintenanceCoordinator(true);
        Ticket ticket = createTicket(cr, TicketStatus.APPROVED);
        // Attempting to assign CR user instead of MAINTENANCE_WORKER
        TicketTransitionRequest req = new TicketTransitionRequest(
                TicketStatus.ASSIGNED, "Invalid assignment", String.valueOf(cr.getId()));

        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker1@test.local"))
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
    void workerHoldForPartsRequiresNoteAndNotifiesTheCoordinator() throws Exception {
        worker2.setMaintenanceCoordinator(true);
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

        mockMvc.perform(get("/api/notifications?unreadOnly=true").session(login(worker2.getEmail())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.type == 'TICKET_AWAITING_PARTS')].ticketId",
                        hasItem(ticket.getId().toString())))
                .andExpect(jsonPath("$[?(@.type == 'TICKET_AWAITING_PARTS')].message",
                        hasItem(containsString("Need 2x 25A fuses"))));
        mockMvc.perform(get("/api/notifications?unreadOnly=true").session(login(cr.getEmail())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.type == 'TICKET_AWAITING_PARTS')]").isEmpty());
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
    void coordinatorCanRejectTicketWithMandatoryNote() throws Exception {
        worker1.setMaintenanceCoordinator(true);
        Ticket ticket = createTicket(cr, TicketStatus.SUBMITTED);

        // Missing note fails
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker1@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.REJECTED, ""))))
                .andExpect(status().isBadRequest());

        // With note succeeds
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker1@test.local"))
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
                .andExpect(status().isForbidden());
    }

    @Test
    void ticketHistoryAndAuditLogRecordedOnTransitions() throws Exception {
        worker1.setMaintenanceCoordinator(true);
        Ticket ticket = createTicket(cr, TicketStatus.SUBMITTED);

        // The maintenance coordinator rejects the report.
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(login("lc-worker1@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TicketTransitionRequest(TicketStatus.REJECTED, "Not an issue"))))
                .andExpect(status().isOk());

        // Verify TicketEvent
        List<TicketEvent> events = ticketEventRepository.findByTicket_IdOrderByCreatedAtAsc(ticket.getId());
        assertThat(events).isNotEmpty();
        TicketEvent lastEvent = events.get(events.size() - 1);
        assertThat(lastEvent.getFromStatus()).isEqualTo(TicketStatus.SUBMITTED);
        assertThat(lastEvent.getToStatus()).isEqualTo(TicketStatus.REJECTED);
        assertThat(lastEvent.getActor().getId()).isEqualTo(worker1.getId());
        assertThat(lastEvent.getNote()).isEqualTo("Not an issue");

        // Verify AuditLog
        List<AuditLog> auditLogs = auditLogRepository.findByEntityTypeAndEntityId("TICKET", String.valueOf(ticket.getId()));
        assertThat(auditLogs).isNotEmpty();
        AuditLog audit = auditLogs.get(auditLogs.size() - 1);
        assertThat(audit.getAction()).isEqualTo("TICKET_REJECTED");
        assertThat(audit.getActor().getId()).isEqualTo(worker1.getId());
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

        // Admin sees the ticket timeline without operational actions.
        mockMvc.perform(get("/api/tickets/" + ticket.getId() + "/allowed-transitions")
                        .session(login("lc-admin@test.local")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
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

