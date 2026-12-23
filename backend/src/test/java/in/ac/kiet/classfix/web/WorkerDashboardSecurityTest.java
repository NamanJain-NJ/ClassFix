package in.ac.kiet.classfix.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.CrClassroomAssignment;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketAssignment;
import in.ac.kiet.classfix.domain.TicketChannel;
import in.ac.kiet.classfix.domain.TicketPriority;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.ClassroomRepository;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.TicketAssignmentRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
@Transactional
class WorkerDashboardSecurityTest {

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
    private TicketAssignmentRepository ticketAssignmentRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User worker1;
    private User worker2;
    private User crUser;
    private User adminUser;
    private Classroom classroom;

    @BeforeEach
    void setUp() {
        worker1 = saveUser("work-bob@test.local", "Worker Bob", UserRole.MAINTENANCE_WORKER);
        worker2 = saveUser("work-alice@test.local", "Worker Alice", UserRole.MAINTENANCE_WORKER);
        crUser = saveUser("work-cr@test.local", "CR Charlie", UserRole.CR);
        adminUser = saveUser("work-admin@test.local", "Admin Dave", UserRole.ADMIN);

        classroom = classroomRepository.findByCode("205").orElseThrow();
        if (!crClassroomAssignmentRepository.existsByUser_IdAndClassroom_Id(crUser.getId(), classroom.getId())) {
            CrClassroomAssignment assignment = new CrClassroomAssignment();
            assignment.setUser(crUser);
            assignment.setClassroom(classroom);
            crClassroomAssignmentRepository.save(assignment);
        }
    }

    @Test
    void technicianCanViewTheirProfileAndControlWhatsappOptIn() throws Exception {
        worker1.setProfession("Electrician");
        MockHttpSession workerSession = login(worker1.getEmail());
        String path = "/api/worker/profile";

        mockMvc.perform(get(path).session(workerSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(worker1.getEmail()))
                .andExpect(jsonPath("$.profession").value("Electrician"))
                .andExpect(jsonPath("$.whatsappOptIn").value(false));
        mockMvc.perform(patch(path + "/whatsapp").session(workerSession).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"number\":\"1234\",\"optIn\":true}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(patch(path + "/whatsapp").session(workerSession).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"number\":\"+12025550123\",\"optIn\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.whatsappOptIn").value(true))
                .andExpect(jsonPath("$.whatsappNumber").value("+12025550123"));
        mockMvc.perform(get(path).session(login(worker2.getEmail())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.whatsappOptIn").value(false));
        mockMvc.perform(patch(path + "/whatsapp").session(workerSession).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"optIn\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.whatsappNumber").isEmpty());
        mockMvc.perform(get(path).session(login(crUser.getEmail())))
                .andExpect(status().isForbidden());
    }

    @Test
    void maintenanceDirectoriesExposeOnlyReadOnlyOperationalData() throws Exception {
        worker2.setProfession("Electrician");
        worker2.setContactNumber("555-1234");
        MockHttpSession workerSession = login(worker1.getEmail());
        MockHttpSession crSession = login(crUser.getEmail());

        mockMvc.perform(get("/api/worker/workers").session(workerSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].displayName", hasItem(worker2.getDisplayName())))
                .andExpect(jsonPath("$[*].profession", hasItem("Electrician")))
                .andExpect(jsonPath("$[0].workerAvailability").isNotEmpty())
                .andExpect(jsonPath("$[0].email").doesNotExist())
                .andExpect(jsonPath("$[0].contactNumber").doesNotExist());
        mockMvc.perform(get("/api/worker/assets").session(workerSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].identifier", hasItem("AC-205-01")))
                .andExpect(jsonPath("$[0].classroomCode").isNotEmpty());
        mockMvc.perform(get("/api/worker/workers").session(crSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/worker/assets").session(crSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/users").session(workerSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/assets").session(workerSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/worker/dispatch/workers").session(workerSession)).andExpect(status().isForbidden());
    }

    @Test
    void unauthenticatedWorkerDashboardIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/worker/dashboard")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/worker/tickets")).andExpect(status().isUnauthorized());
    }

    @Test
    void crAndAdminCannotAccessWorkerEndpoints() throws Exception {
        MockHttpSession crSession = login(crUser.getEmail());
        mockMvc.perform(get("/api/worker/dashboard").session(crSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/worker/tickets").session(crSession)).andExpect(status().isForbidden());

        MockHttpSession adminSession = login(adminUser.getEmail());
        mockMvc.perform(get("/api/worker/dashboard").session(adminSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/worker/tickets").session(adminSession)).andExpect(status().isForbidden());
    }

    @Test
    void workerCanAccessDashboardWithMetricsAndQueues() throws Exception {
        // Ticket 1: assigned to worker 1 in ASSIGNED status
        Ticket t1 = createTicket(classroom, "Fan making noise", TicketStatus.ASSIGNED, TicketChannel.STANDARD);
        assignWorker(t1, worker1);

        // Ticket 2: assigned to worker 1 in IN_PROGRESS status
        Ticket t2 = createTicket(classroom, "Projector flicker", TicketStatus.IN_PROGRESS, TicketChannel.STANDARD);
        assignWorker(t2, worker1);

        // Ticket 3: assigned to worker 1 in AWAITING_PARTS status (on hold)
        Ticket t3 = createTicket(classroom, "AC compressor leaking", TicketStatus.AWAITING_PARTS, TicketChannel.STANDARD);
        assignWorker(t3, worker1);

        // Ticket 4: assigned to worker 2 (should NOT appear in worker 1 active work)
        Ticket t4 = createTicket(classroom, "Light bulb replacement", TicketStatus.IN_PROGRESS, TicketChannel.STANDARD);
        assignWorker(t4, worker2);

        // Ticket 5: QuickFix claimable ticket (SUBMITTED, unassigned)
        Ticket t5 = createTicket(classroom, "Desk screw loose", TicketStatus.SUBMITTED, TicketChannel.QUICKFIX);

        // Ticket 6: Standard APPROVED ticket (claimable, unassigned)
        Ticket t6 = createTicket(classroom, "Smart board calibration", TicketStatus.APPROVED, TicketChannel.STANDARD);

        MockHttpSession session = login(worker1.getEmail());

        mockMvc.perform(get("/api/worker/dashboard").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.assigned").value(1))
                .andExpect(jsonPath("$.summary.inProgress").value(1))
                .andExpect(jsonPath("$.summary.awaitingParts").value(1))
                .andExpect(jsonPath("$.summary.escalated").value(0))
                .andExpect(jsonPath("$.summary.quickFixCount").value(1))
                .andExpect(jsonPath("$.summary.availableToClaim").value(2))
                .andExpect(jsonPath("$.assignedTickets.length()").value(2)) // t1 (ASSIGNED) and t2 (IN_PROGRESS)
                .andExpect(jsonPath("$.assignedTickets[*].id", hasItem(String.valueOf(t1.getId()))))
                .andExpect(jsonPath("$.assignedTickets[*].id", hasItem(String.valueOf(t2.getId()))))
                .andExpect(jsonPath("$.assignedTickets[*].id", not(hasItem(String.valueOf(t4.getId())))))
                .andExpect(jsonPath("$.onHoldTickets.length()").value(1))
                .andExpect(jsonPath("$.onHoldTickets[0].id").value(String.valueOf(t3.getId())))
                .andExpect(jsonPath("$.quickFixTickets.length()").value(1))
                .andExpect(jsonPath("$.quickFixTickets[0].id").value(String.valueOf(t5.getId())))
                .andExpect(jsonPath("$.availableToClaim.length()").value(2));
    }

    @Test
    void workerCanClaimApprovedTicket() throws Exception {
        Ticket ticket = createTicket(classroom, "Table switch broken", TicketStatus.APPROVED, TicketChannel.STANDARD);

        MockHttpSession session = login(worker1.getEmail());

        mockMvc.perform(post("/api/worker/tickets/" + ticket.getId() + "/claim")
                        .with(csrf())
                        .session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ASSIGNED"))
                .andExpect(jsonPath("$.assignedWorkerName").value("Worker Bob"));

        // Verify assignment in DB
        Ticket updated = ticketRepository.findById(ticket.getId()).orElseThrow();
        assertThat(updated.getStatus()).isEqualTo(TicketStatus.ASSIGNED);
        assertThat(ticketAssignmentRepository.existsByTicket_IdAndWorker_IdAndEndedAtIsNull(ticket.getId(), worker1.getId()))
                .isTrue();

        // Second worker cannot claim already assigned ticket (409 Conflict)
        MockHttpSession session2 = login(worker2.getEmail());
        mockMvc.perform(post("/api/worker/tickets/" + ticket.getId() + "/claim")
                        .with(csrf())
                        .session(session2))
                .andExpect(status().isConflict());
    }

    @Test
    void workerCanClaimQuickFixSubmittedTicket() throws Exception {
        Ticket ticket = createTicket(classroom, "Quick door hinge fix", TicketStatus.SUBMITTED, TicketChannel.QUICKFIX);

        MockHttpSession session = login(worker1.getEmail());

        mockMvc.perform(post("/api/worker/tickets/" + ticket.getId() + "/claim")
                        .with(csrf())
                        .session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ASSIGNED"))
                .andExpect(jsonPath("$.assignedWorkerName").value("Worker Bob"));
    }

    @Test
    void workerCannotClaimUnapprovedStandardTicket() throws Exception {
        Ticket ticket = createTicket(classroom, "Standard unapproved ticket", TicketStatus.SUBMITTED, TicketChannel.STANDARD);

        MockHttpSession session = login(worker1.getEmail());

        mockMvc.perform(post("/api/worker/tickets/" + ticket.getId() + "/claim")
                        .with(csrf())
                        .session(session))
                .andExpect(status().isBadRequest());
    }

    @Test
    void workerCanTransitionAssignedTicketThroughLifecycle() throws Exception {
        Ticket ticket = createTicket(classroom, "Fan speed regulator broken", TicketStatus.ASSIGNED, TicketChannel.STANDARD);
        assignWorker(ticket, worker1);

        MockHttpSession session = login(worker1.getEmail());

        // 1. ASSIGNED -> IN_PROGRESS
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"IN_PROGRESS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        // 2. IN_PROGRESS -> AWAITING_PARTS requires note
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"AWAITING_PARTS\"}"))
                .andExpect(status().isBadRequest());

        // 3. IN_PROGRESS -> AWAITING_PARTS with note
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"AWAITING_PARTS\",\"note\":\"Need 2.5uF capacitor\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("AWAITING_PARTS"));

        // 4. AWAITING_PARTS -> IN_PROGRESS
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"IN_PROGRESS\",\"note\":\"Capacitor received\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        // 5. IN_PROGRESS -> RESOLVED requires resolution note
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"RESOLVED\"}"))
                .andExpect(status().isBadRequest());

        // 6. IN_PROGRESS -> RESOLVED with resolution note
        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"RESOLVED\",\"note\":\"Replaced capacitor and verified speed control.\"}") )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"));
    }

    @Test
    void workerCannotTransitionTicketsAssignedToOthers() throws Exception {
        Ticket ticket = createTicket(classroom, "AC maintenance", TicketStatus.ASSIGNED, TicketChannel.STANDARD);
        assignWorker(ticket, worker1);

        MockHttpSession session2 = login(worker2.getEmail());

        mockMvc.perform(post("/api/tickets/" + ticket.getId() + "/transitions")
                        .with(csrf())
                        .session(session2)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStatus\":\"IN_PROGRESS\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void workerPhotoAttachmentAuthorization() throws Exception {
        Ticket assignedTicket = createTicket(classroom, "Projector repair", TicketStatus.IN_PROGRESS, TicketChannel.STANDARD);
        assignWorker(assignedTicket, worker1);

        Ticket unassignedTicket = createTicket(classroom, "Table switch", TicketStatus.APPROVED, TicketChannel.STANDARD);

        MockHttpSession session = login(worker1.getEmail());

        MockMultipartFile file = new MockMultipartFile(
                "file", "repair.png", "image/png", "fake-image-bytes".getBytes());

        // 1. Worker can upload photo to assigned ticket (201 Created)
        MvcResult upload = mockMvc.perform(multipart("/api/tickets/" + assignedTicket.getId() + "/attachments")
                        .file(file)
                        .with(csrf())
                        .session(session))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.originalFilename").value("repair.png"))
                .andReturn();
        String photoUrl = objectMapper.readTree(upload.getResponse().getContentAsString()).get("url").asText();
        mockMvc.perform(get(photoUrl).session(session))
                .andExpect(status().isOk())
                .andExpect(content().bytes(file.getBytes()));

        // 2. Worker cannot upload photo to unassigned ticket (403 Forbidden)
        mockMvc.perform(multipart("/api/tickets/" + unassignedTicket.getId() + "/attachments")
                        .file(file)
                        .with(csrf())
                        .session(session))
                .andExpect(status().isForbidden());

        // 3. Worker cannot upload photo to ticket assigned to someone else (403 Forbidden)
        MockHttpSession session2 = login(worker2.getEmail());
        mockMvc.perform(get(photoUrl).session(session2)).andExpect(status().isForbidden());
        mockMvc.perform(multipart("/api/tickets/" + assignedTicket.getId() + "/attachments")
                        .file(file)
                        .with(csrf())
                        .session(session2))
                .andExpect(status().isForbidden());
    }

    @Test
    void workerQueueEndpointsFilterCorrectly() throws Exception {
        Ticket active = createTicket(classroom, "Active ticket", TicketStatus.IN_PROGRESS, TicketChannel.STANDARD);
        assignWorker(active, worker1);

        Ticket onHold = createTicket(classroom, "On hold ticket", TicketStatus.AWAITING_PARTS, TicketChannel.STANDARD);
        assignWorker(onHold, worker1);

        Ticket quickFix = createTicket(classroom, "QuickFix ticket", TicketStatus.SUBMITTED, TicketChannel.QUICKFIX);

        Ticket claimable = createTicket(classroom, "Claimable ticket", TicketStatus.APPROVED, TicketChannel.STANDARD);

        Ticket resolved = createTicket(classroom, "Resolved ticket", TicketStatus.RESOLVED, TicketChannel.STANDARD);
        assignWorker(resolved, worker1);

        MockHttpSession session = login(worker1.getEmail());

        // active queue
        mockMvc.perform(get("/api/worker/tickets?queue=active").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(String.valueOf(active.getId()))))
                .andExpect(jsonPath("$[*].id", not(hasItem(String.valueOf(onHold.getId())))))
                .andExpect(jsonPath("$[*].id", not(hasItem(String.valueOf(resolved.getId())))));

        // on_hold queue
        mockMvc.perform(get("/api/worker/tickets?queue=on_hold").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(String.valueOf(onHold.getId()))))
                .andExpect(jsonPath("$[*].id", not(hasItem(String.valueOf(active.getId())))));

        // quickfix queue
        mockMvc.perform(get("/api/worker/tickets?queue=quickfix").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(String.valueOf(quickFix.getId()))));

        // available queue
        mockMvc.perform(get("/api/worker/tickets?queue=available").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(String.valueOf(claimable.getId()))))
                .andExpect(jsonPath("$[*].id", hasItem(String.valueOf(quickFix.getId()))));

        // history queue
        mockMvc.perform(get("/api/worker/tickets?queue=history").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(String.valueOf(resolved.getId()))));
    }

    private Ticket createTicket(Classroom room, String description, TicketStatus status, TicketChannel channel) {
        Ticket ticket = new Ticket();
        ticket.setClassroom(room);
        ticket.setReporter(crUser);
        ticket.setCategory("FURNITURE");
        ticket.setPriority(TicketPriority.MEDIUM);
        ticket.setChannel(channel);
        ticket.setStatus(status);
        ticket.setDescription(description);
        return ticketRepository.saveAndFlush(ticket);
    }

    private void assignWorker(Ticket ticket, User worker) {
        TicketAssignment assignment = new TicketAssignment();
        assignment.setTicket(ticket);
        assignment.setWorker(worker);
        assignment.setAssignedBy(adminUser);
        assignment.setAssignedAt(Instant.now());
        ticketAssignmentRepository.saveAndFlush(assignment);
    }

    private MockHttpSession login(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return (MockHttpSession) result.getRequest().getSession();
    }

    private User saveUser(String email, String name, UserRole role) {
        User user = new User();
        user.setEmail(email);
        user.setDisplayName(name);
        user.setRole(role);
        user.setStatus(UserStatus.ACTIVE);
        user.setPasswordHash(passwordEncoder.encode(PASSWORD));
        return userRepository.save(user);
    }
}

