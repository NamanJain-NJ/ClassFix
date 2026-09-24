package in.ac.kiet.classfix.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.CrClassroomAssignment;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.ClassroomRepository;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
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
class CrDashboardSecurityTest {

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
    private PasswordEncoder passwordEncoder;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User assignedCr;
    private User otherCr;
    private Classroom room205;
    private Classroom room206;

    @BeforeEach
    void setUp() {
        assignedCr = saveUser("dash-cr@test.local", "Dashboard CR", UserRole.CR);
        otherCr = saveUser("dash-other-cr@test.local", "Other CR", UserRole.CR);
        saveUser("dash-worker@test.local", "Worker", UserRole.MAINTENANCE_WORKER);
        saveUser("dash-admin@test.local", "Admin", UserRole.ADMIN);
        room205 = classroomRepository.findByCode("205").orElseThrow();
        room206 = classroomRepository.findByCode("206").orElseThrow();
        assign(assignedCr, room205);
        assign(otherCr, room206);
    }

    @Test
    void unauthenticatedOverviewIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/cr/overview")).andExpect(status().isUnauthorized());
    }

    @Test
    void workerAndAdminCannotReadCrOverview() throws Exception {
        mockMvc.perform(get("/api/cr/overview").session(login("dash-worker@test.local")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/cr/overview").session(login("dash-admin@test.local")))
                .andExpect(status().isForbidden());
    }

    @Test
    void crOverviewIncludesAssignedClassroomSectionAndLiveTicketCounts() throws Exception {
        createTicket(login("dash-cr@test.local"), room205.getId(), "Chair");
        String inProgressId = createTicket(login("dash-cr@test.local"), room205.getId(), "Fan");
        String pendingId = createTicket(login("dash-cr@test.local"), room205.getId(), "Light");
        String resolvedId = createTicket(login("dash-cr@test.local"), room205.getId(), "Board");
        String reopenedId = createTicket(login("dash-cr@test.local"), room205.getId(), "Door");
        setStatus(inProgressId, TicketStatus.IN_PROGRESS);
        setStatus(pendingId, TicketStatus.RESOLVED);
        setStatus(resolvedId, TicketStatus.VERIFIED);
        setStatus(reopenedId, TicketStatus.REJECTED_RESOLUTION);
        createTicket(login("dash-other-cr@test.local"), room206.getId(), "Other room");

        mockMvc.perform(get("/api/cr/overview").session(login("dash-cr@test.local")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.classrooms.length()").value(1))
                .andExpect(jsonPath("$.classrooms[0].code").value("205"))
                .andExpect(jsonPath("$.classrooms[0].departmentName").value("School of Computer Applications"))
                .andExpect(jsonPath("$.classrooms[0].programName").value("Master of Computer Applications"))
                .andExpect(jsonPath("$.classrooms[0].yearLabel").value("First Year"))
                .andExpect(jsonPath("$.classrooms[0].sectionName").value("A"))
                .andExpect(jsonPath("$.classrooms[*].code", not(hasItem("206"))))
                .andExpect(jsonPath("$.summary.open").value(1))
                .andExpect(jsonPath("$.summary.inProgress").value(1))
                .andExpect(jsonPath("$.summary.verificationPending").value(1))
                .andExpect(jsonPath("$.summary.resolved").value(1))
                .andExpect(jsonPath("$.summary.reopened").value(1))
                .andExpect(jsonPath("$.recentUpdates[0].summary").isString());
    }

    @Test
    void crTicketListDoesNotIncludeAnotherCrsTickets() throws Exception {
        String ownId = createTicket(login("dash-cr@test.local"), room205.getId(), "Mine");
        String otherId = createTicket(login("dash-other-cr@test.local"), room206.getId(), "Theirs");
        MvcResult result = mockMvc.perform(get("/api/tickets").session(login("dash-cr@test.local")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(ownId)))
                .andExpect(jsonPath("$[*].id", not(hasItem(otherId))))
                .andReturn();
        assertThat(result.getResponse().getContentAsString()).doesNotContain("Theirs");
        mockMvc.perform(get("/api/tickets/" + otherId).session(login("dash-cr@test.local")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/tickets").session(login("dash-worker@test.local")))
                .andExpect(status().isForbidden());
    }

    @Test
    void crCanVerifyAndRejectOnlyFromResolved() throws Exception {
        MockHttpSession session = login("dash-cr@test.local");
        String ticketId = createTicket(session, room205.getId(), "Check the projector");
        mockMvc.perform(post("/api/tickets/" + ticketId + "/verify")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isConflict());
        setStatus(ticketId, TicketStatus.RESOLVED);
        mockMvc.perform(post("/api/tickets/" + ticketId + "/verify")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VERIFIED"));

        String rejectId = createTicket(session, room205.getId(), "Check the chairs");
        setStatus(rejectId, TicketStatus.RESOLVED);
        mockMvc.perform(post("/api/tickets/" + rejectId + "/reject-resolution")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"note\":\"\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/tickets/" + rejectId + "/reject-resolution")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"note\":\"Still broken\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED_RESOLUTION"));
    }

    @Test
    void crCannotChangeAnotherCrsResolutionOrMaintenanceStatus() throws Exception {
        String otherId = createTicket(login("dash-other-cr@test.local"), room206.getId(), "Other");
        setStatus(otherId, TicketStatus.RESOLVED);
        MockHttpSession session = login("dash-cr@test.local");
        mockMvc.perform(post("/api/tickets/" + otherId + "/verify")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/tickets/" + otherId)
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_PROGRESS\"}"))
                .andExpect(result -> assertThat(result.getResponse().getStatus()).isIn(403, 404, 405));
    }

    @Test
    void workerCannotVerifyResolution() throws Exception {
        String ticketId = createTicket(login("dash-cr@test.local"), room205.getId(), "Worker should not verify");
        setStatus(ticketId, TicketStatus.RESOLVED);
        mockMvc.perform(get("/api/tickets/" + ticketId).session(login("dash-worker@test.local")))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/tickets/" + ticketId + "/verify")
                        .with(csrf())
                        .session(login("dash-worker@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void crCannotUseAdminFeaturesOrChangeRoles() throws Exception {
        MockHttpSession session = login("dash-cr@test.local");
        mockMvc.perform(get("/api/admin/users").session(session)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/classrooms").session(session)).andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/admin/users/" + otherCr.getId() + "/status")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"DISABLED\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/admin/users/" + otherCr.getId())
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"ADMIN\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void quickFixRequiresAnActiveCategory() throws Exception {
        MockHttpSession session = login("dash-cr@test.local");
        mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classroomId\":\""
                                + room205.getId()
                                + "\",\"category\":\"NOT_A_CATEGORY\",\"priority\":\"LOW\",\"description\":\"Small job\",\"channel\":\"QUICKFIX\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classroomId\":\""
                                + room205.getId()
                                + "\",\"category\":\"FURNITURE\",\"priority\":\"LOW\",\"description\":\"Loose desk\",\"channel\":\"QUICKFIX\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.channel").value("QUICKFIX"));
        mockMvc.perform(get("/api/quickfix/categories").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].code").isString())
                .andExpect(jsonPath("$[0].label").isString());
        mockMvc.perform(get("/api/quickfix/categories").session(login("dash-worker@test.local")))
                .andExpect(status().isForbidden());
    }

    private String createTicket(MockHttpSession session, Long classroomId, String description) throws Exception {
        MvcResult created = mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classroomId\":\""
                                + classroomId
                                + "\",\"category\":\"FURNITURE\",\"priority\":\"MEDIUM\",\"description\":\""
                                + description
                                + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asText();
    }

    private void setStatus(String ticketId, TicketStatus status) {
        Ticket ticket = ticketRepository.findById(Long.valueOf(ticketId)).orElseThrow();
        ticket.setStatus(status);
        ticketRepository.saveAndFlush(ticket);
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

    private void assign(User user, Classroom classroom) {
        if (!crClassroomAssignmentRepository.existsByUser_IdAndClassroom_Id(user.getId(), classroom.getId())) {
            CrClassroomAssignment assignment = new CrClassroomAssignment();
            assignment.setUser(user);
            assignment.setClassroom(classroom);
            crClassroomAssignmentRepository.save(assignment);
        }
    }
}
