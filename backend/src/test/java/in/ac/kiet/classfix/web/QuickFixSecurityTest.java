package in.ac.kiet.classfix.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.CrClassroomAssignment;
import in.ac.kiet.classfix.domain.QuickFixCategory;
import in.ac.kiet.classfix.domain.QuickFixRequest;
import in.ac.kiet.classfix.domain.QuickFixStatus;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketChannel;
import in.ac.kiet.classfix.domain.TicketPriority;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.ClassroomRepository;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.QuickFixCategoryRepository;
import in.ac.kiet.classfix.repository.QuickFixRequestRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.web.dto.CreateTicketRequest;
import in.ac.kiet.classfix.web.dto.ResolveQuickFixRequest;
import in.ac.kiet.classfix.web.dto.ReviewQuickFixRequest;
import in.ac.kiet.classfix.web.dto.VerifyQuickFixRequest;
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
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
@Transactional
class QuickFixSecurityTest {

    private static final String PASSWORD = "password-123456";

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
    private QuickFixRequestRepository quickFixRequestRepository;

    @Autowired
    private QuickFixCategoryRepository quickFixCategoryRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User adminUser;
    private User crUser;
    private User otherCrUser;
    private User workerUser;
    private Classroom classroom;

    @BeforeEach
    void setUp() {
        adminUser = saveUser("qf-admin@test.local", "QF Admin", UserRole.ADMIN);
        crUser = saveUser("qf-cr@test.local", "QF CR", UserRole.CR);
        otherCrUser = saveUser("qf-other-cr@test.local", "QF Other CR", UserRole.CR);
        workerUser = saveUser("qf-worker@test.local", "QF Worker", UserRole.MAINTENANCE_WORKER);

        classroom = new Classroom();
        classroom.setCode("QF-101");
        classroom.setLabel("QuickFix Room 101");
        classroom.setActive(true);
        classroomRepository.save(classroom);

        CrClassroomAssignment assignment = new CrClassroomAssignment();
        assignment.setUser(crUser);
        assignment.setClassroom(classroom);
        crClassroomAssignmentRepository.save(assignment);

        // Ensure PROJECTOR and ELECTRICAL exist as active QuickFix categories
        if (quickFixCategoryRepository.findByCodeAndActiveTrue("PROJECTOR").isEmpty()) {
            QuickFixCategory cat = new QuickFixCategory();
            cat.setCode("PROJECTOR");
            cat.setLabel("Projector");
            cat.setActive(true);
            quickFixCategoryRepository.save(cat);
        }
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

    private MockHttpSession loginAs(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return (MockHttpSession) result.getRequest().getSession(false);
    }

    @Test
    void unauthenticatedRequestsFailWith401() throws Exception {
        mockMvc.perform(get("/api/quickfix/requests"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/quickfix/tickets/1/request").with(csrf()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void requestQuickFixDuringTicketCreation_createsPendingQuickFixRequest() throws Exception {
        MockHttpSession crSession = loginAs(crUser.getEmail());

        CreateTicketRequest req = new CreateTicketRequest(
                String.valueOf(classroom.getId()),
                "PROJECTOR",
                TicketPriority.HIGH,
                "Projector HDMI cable broken",
                TicketChannel.QUICKFIX
        );

        MvcResult result = mockMvc.perform(post("/api/tickets")
                        .session(crSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.channel", is("QUICKFIX")))
                .andExpect(jsonPath("$.status", is("SUBMITTED")))
                .andReturn();

        String ticketIdStr = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.id");
        Long ticketId = Long.parseLong(ticketIdStr);

        QuickFixRequest qfRequest = quickFixRequestRepository.findTopByTicket_IdOrderByCreatedAtDesc(ticketId)
                .orElseThrow();
        assertThat(qfRequest.getStatus()).isEqualTo(QuickFixStatus.REQUESTED);
        assertThat(qfRequest.getRequestedBy().getId()).isEqualTo(crUser.getId());
        assertThat(qfRequest.getRequestedAt()).isNotNull();
    }

    @Test
    void requestQuickFixOnExistingTicket_success() throws Exception {
        MockHttpSession crSession = loginAs(crUser.getEmail());

        // Create standard ticket first
        CreateTicketRequest req = new CreateTicketRequest(
                String.valueOf(classroom.getId()),
                "PROJECTOR",
                TicketPriority.MEDIUM,
                "Projector remote battery dead",
                TicketChannel.STANDARD
        );

        MvcResult result = mockMvc.perform(post("/api/tickets")
                        .session(crSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.channel", is("STANDARD")))
                .andReturn();

        String ticketId = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.id");

        // Request QuickFix on existing ticket
        mockMvc.perform(post("/api/quickfix/tickets/" + ticketId + "/request")
                        .session(crSession)
                        .with(csrf()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status", is("REQUESTED")))
                .andExpect(jsonPath("$.ticketId", is(ticketId)));

        Ticket updatedTicket = ticketRepository.findById(Long.parseLong(ticketId)).orElseThrow();
        assertThat(updatedTicket.getChannel()).isEqualTo(TicketChannel.QUICKFIX);
    }

    @Test
    void requestQuickFixOnExistingTicket_unauthorizedCrFailsWith403() throws Exception {
        MockHttpSession crSession = loginAs(crUser.getEmail());
        MockHttpSession otherCrSession = loginAs(otherCrUser.getEmail());

        CreateTicketRequest req = new CreateTicketRequest(
                String.valueOf(classroom.getId()),
                "PROJECTOR",
                TicketPriority.MEDIUM,
                "Room 101 smartboard not booting",
                TicketChannel.STANDARD
        );

        MvcResult result = mockMvc.perform(post("/api/tickets")
                        .session(crSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        String ticketId = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.id");

        // Other CR (not assigned to this room and not reporter) attempts to request QuickFix
        mockMvc.perform(post("/api/quickfix/tickets/" + ticketId + "/request")
                        .session(otherCrSession)
                        .with(csrf()))
                .andExpect(status().isForbidden());
    }

    @Test
    void coordinatorAssignsQuickFixAndTechnicianStartsIt() throws Exception {
        User coordinator = saveUser("qf-coordinator@test.local", "Coordinator", UserRole.MAINTENANCE_WORKER);
        coordinator.setMaintenanceCoordinator(true);

        var report = new CreateTicketRequest(String.valueOf(classroom.getId()), "PROJECTOR",
                TicketPriority.HIGH, "Projector is failing during class", TicketChannel.QUICKFIX);
        String created = mockMvc.perform(post("/api/tickets").session(loginAs(crUser.getEmail())).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(report)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long ticketId = objectMapper.readTree(created).get("id").asLong();
        long requestId = quickFixRequestRepository.findTopByTicket_IdOrderByCreatedAtDesc(ticketId).orElseThrow().getId();
        String path = "/api/quickfix/requests/" + requestId;
        MockHttpSession technicianSession = loginAs(workerUser.getEmail());
        MockHttpSession coordinatorSession = loginAs(coordinator.getEmail());

        mockMvc.perform(post(path + "/start").session(technicianSession).with(csrf()))
                .andExpect(status().isForbidden());
        mockMvc.perform(post(path + "/review").session(coordinatorSession).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"ACCEPT\"}"))
                .andExpect(status().isBadRequest());

        var assignment = new ReviewQuickFixRequest("ACCEPT", null, workerUser.getId().toString());
        mockMvc.perform(post(path + "/review").session(coordinatorSession).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(assignment)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedWorkerName").value(workerUser.getDisplayName()));
        mockMvc.perform(post(path + "/start").session(coordinatorSession).with(csrf()))
                .andExpect(status().isForbidden());
        mockMvc.perform(post(path + "/start").session(technicianSession).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));
    }

    @Test
    void staffReview_acceptQuickFix() throws Exception {
        MockHttpSession crSession = loginAs(crUser.getEmail());
        MockHttpSession workerSession = loginAs(workerUser.getEmail());

        // CR creates QuickFix
        CreateTicketRequest req = new CreateTicketRequest(
                String.valueOf(classroom.getId()),
                "PROJECTOR",
                TicketPriority.HIGH,
                "Projector audio jack bent",
                TicketChannel.QUICKFIX
        );
        MvcResult ticketRes = mockMvc.perform(post("/api/tickets")
                        .session(crSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        String ticketIdStr = com.jayway.jsonpath.JsonPath.read(ticketRes.getResponse().getContentAsString(), "$.id");
        Long ticketId = Long.parseLong(ticketIdStr);
        QuickFixRequest qfRequest = quickFixRequestRepository.findTopByTicket_IdOrderByCreatedAtDesc(ticketId).orElseThrow();

        // Worker reviews and accepts request
        ReviewQuickFixRequest reviewReq = new ReviewQuickFixRequest("ACCEPT", "Audio jack replacement available", null);
        mockMvc.perform(post("/api/quickfix/requests/" + qfRequest.getId() + "/review")
                        .session(workerSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reviewReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("ACCEPTED")))
                .andExpect(jsonPath("$.reviewedByName", is("QF Worker")))
                .andExpect(jsonPath("$.assignedWorkerName", is("QF Worker")));

        Ticket ticket = ticketRepository.findById(ticketId).orElseThrow();
        assertThat(ticket.getStatus()).isEqualTo(TicketStatus.ASSIGNED);
    }

    @Test
    void staffReview_declineQuickFix_requiresReason_andRevertsToStandard() throws Exception {
        MockHttpSession crSession = loginAs(crUser.getEmail());
        MockHttpSession workerSession = loginAs(workerUser.getEmail());

        CreateTicketRequest req = new CreateTicketRequest(
                String.valueOf(classroom.getId()),
                "PROJECTOR",
                TicketPriority.HIGH,
                "Projector motherboard blown",
                TicketChannel.QUICKFIX
        );
        MvcResult ticketRes = mockMvc.perform(post("/api/tickets")
                        .session(crSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        String ticketIdStr = com.jayway.jsonpath.JsonPath.read(ticketRes.getResponse().getContentAsString(), "$.id");
        Long ticketId = Long.parseLong(ticketIdStr);
        QuickFixRequest qfRequest = quickFixRequestRepository.findTopByTicket_IdOrderByCreatedAtDesc(ticketId).orElseThrow();

        // Attempt decline without reason -> fails with 400
        ReviewQuickFixRequest blankReason = new ReviewQuickFixRequest("DECLINE", "", null);
        mockMvc.perform(post("/api/quickfix/requests/" + qfRequest.getId() + "/review")
                        .session(workerSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(blankReason)))
                .andExpect(status().isBadRequest());

        // Decline with reason -> succeeds, reverts to standard
        ReviewQuickFixRequest validDecline = new ReviewQuickFixRequest("DECLINE", "Motherboard replacement requires standard procurement", null);
        mockMvc.perform(post("/api/quickfix/requests/" + qfRequest.getId() + "/review")
                        .session(workerSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validDecline)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("DECLINED")))
                .andExpect(jsonPath("$.reviewReason", is("Motherboard replacement requires standard procurement")));

        Ticket ticket = ticketRepository.findById(ticketId).orElseThrow();
        assertThat(ticket.getChannel()).isEqualTo(TicketChannel.STANDARD);
        assertThat(ticket.getStatus()).isEqualTo(TicketStatus.UNDER_REVIEW);
    }

    @Test
    void workerRepairLifecycle_startWork_and_resolveWithNotes() throws Exception {
        MockHttpSession crSession = loginAs(crUser.getEmail());
        MockHttpSession workerSession = loginAs(workerUser.getEmail());

        // 1. CR creates QuickFix
        CreateTicketRequest req = new CreateTicketRequest(
                String.valueOf(classroom.getId()),
                "PROJECTOR",
                TicketPriority.HIGH,
                "Loose projector mount screws",
                TicketChannel.QUICKFIX
        );
        MvcResult ticketRes = mockMvc.perform(post("/api/tickets")
                        .session(crSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        Long ticketId = Long.parseLong(com.jayway.jsonpath.JsonPath.read(ticketRes.getResponse().getContentAsString(), "$.id"));
        QuickFixRequest qfRequest = quickFixRequestRepository.findTopByTicket_IdOrderByCreatedAtDesc(ticketId).orElseThrow();

        MockHttpSession adminSession = loginAs(adminUser.getEmail());
        String quickFixPath = "/api/quickfix/requests/" + qfRequest.getId();
        mockMvc.perform(get(quickFixPath).session(adminSession)).andExpect(status().isOk());
        mockMvc.perform(post(quickFixPath + "/review").session(adminSession).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewQuickFixRequest("ACCEPT", null, null))))
                .andExpect(status().isForbidden());
        mockMvc.perform(post(quickFixPath + "/start").session(adminSession).with(csrf()))
                .andExpect(status().isForbidden());
        // 2. Worker accepts
        ReviewQuickFixRequest reviewReq = new ReviewQuickFixRequest("ACCEPT", "Taking immediate action", null);
        mockMvc.perform(post("/api/quickfix/requests/" + qfRequest.getId() + "/review")
                        .session(workerSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reviewReq)))
                .andExpect(status().isOk());

        // 3. Worker starts work -> IN_PROGRESS
        mockMvc.perform(post("/api/quickfix/requests/" + qfRequest.getId() + "/start")
                        .session(workerSession)
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("IN_PROGRESS")));

        Ticket inProgressTicket = ticketRepository.findById(ticketId).orElseThrow();
        assertThat(inProgressTicket.getStatus()).isEqualTo(TicketStatus.IN_PROGRESS);

        // 4. Worker resolves without note -> 400
        mockMvc.perform(post("/api/quickfix/requests/" + qfRequest.getId() + "/resolve")
                        .session(workerSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ResolveQuickFixRequest(""))))
                .andExpect(status().isBadRequest());

        // 5. Worker resolves with note -> RESOLVED
        mockMvc.perform(post("/api/quickfix/requests/" + qfRequest.getId() + "/resolve")
                        .session(workerSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ResolveQuickFixRequest("Tightened mounting bolts and aligned projector angle"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("RESOLVED")))
                .andExpect(jsonPath("$.resolutionNote", is("Tightened mounting bolts and aligned projector angle")));

        Ticket resolvedTicket = ticketRepository.findById(ticketId).orElseThrow();
        assertThat(resolvedTicket.getStatus()).isEqualTo(TicketStatus.VERIFICATION_PENDING);

        mockMvc.perform(post(quickFixPath + "/verify").session(adminSession).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VerifyQuickFixRequest(true, "Checked"))))
                .andExpect(status().isForbidden());

        // 6. CR verifies and confirms
        mockMvc.perform(post("/api/quickfix/requests/" + qfRequest.getId() + "/verify")
                        .session(crSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VerifyQuickFixRequest(true, "Projector is rigid and works well"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verifiedByName", is("QF CR")));

        Ticket verifiedTicket = ticketRepository.findById(ticketId).orElseThrow();
        assertThat(verifiedTicket.getStatus()).isEqualTo(TicketStatus.VERIFIED);
    }

    @Test
    void crVerification_rejectResolution_escalatesTicket() throws Exception {
        MockHttpSession crSession = loginAs(crUser.getEmail());
        MockHttpSession workerSession = loginAs(workerUser.getEmail());

        CreateTicketRequest req = new CreateTicketRequest(
                String.valueOf(classroom.getId()),
                "PROJECTOR",
                TicketPriority.HIGH,
                "Display flickers intermittently",
                TicketChannel.QUICKFIX
        );
        MvcResult ticketRes = mockMvc.perform(post("/api/tickets")
                        .session(crSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        Long ticketId = Long.parseLong(com.jayway.jsonpath.JsonPath.read(ticketRes.getResponse().getContentAsString(), "$.id"));
        QuickFixRequest qfRequest = quickFixRequestRepository.findTopByTicket_IdOrderByCreatedAtDesc(ticketId).orElseThrow();

        // Accept and resolve
        mockMvc.perform(post("/api/quickfix/requests/" + qfRequest.getId() + "/review")
                        .session(workerSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ReviewQuickFixRequest("ACCEPT", "Checking cable", null))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/quickfix/requests/" + qfRequest.getId() + "/resolve")
                        .session(workerSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ResolveQuickFixRequest("Re-plugged HDMI"))))
                .andExpect(status().isOk());

        // CR rejects resolution without note -> 400
        mockMvc.perform(post("/api/quickfix/requests/" + qfRequest.getId() + "/verify")
                        .session(crSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VerifyQuickFixRequest(false, ""))))
                .andExpect(status().isBadRequest());

        // CR rejects resolution with note -> transitions to ESCALATED
        mockMvc.perform(post("/api/quickfix/requests/" + qfRequest.getId() + "/verify")
                        .session(crSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VerifyQuickFixRequest(false, "Flickering resumed after 2 minutes"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("ESCALATED")));

        Ticket ticket = ticketRepository.findById(ticketId).orElseThrow();
        assertThat(ticket.getChannel()).isEqualTo(TicketChannel.STANDARD);
        assertThat(ticket.getStatus()).isEqualTo(TicketStatus.REJECTED_RESOLUTION);
    }

    @Test
    void crCannotReviewOrAcceptQuickFix() throws Exception {
        MockHttpSession crSession = loginAs(crUser.getEmail());

        ReviewQuickFixRequest reviewReq = new ReviewQuickFixRequest("ACCEPT", "Self approving", null);
        mockMvc.perform(post("/api/quickfix/requests/1/review")
                        .session(crSession)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reviewReq)))
                .andExpect(status().isForbidden());
    }
}
