package in.ac.kiet.classfix.web;

import static org.hamcrest.Matchers.containsString;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.CrClassroomAssignment;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.ClassroomQrRepository;
import in.ac.kiet.classfix.repository.ClassroomRepository;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.service.AdminClassroomService;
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
class ClassroomQrSecurityTest {

    private static final String PASSWORD = "correct-horse-battery";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ClassroomRepository classroomRepository;

    @Autowired
    private ClassroomQrRepository classroomQrRepository;

    @Autowired
    private CrClassroomAssignmentRepository crClassroomAssignmentRepository;

    @Autowired
    private AdminClassroomService adminClassroomService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User assignedCr;
    private User otherCr;
    private User worker;
    private Classroom room205;
    private Classroom room206;
    private String activeToken;

    @BeforeEach
    void setUp() {
        assignedCr = saveUser("assigned-cr@test.local", "Assigned CR", UserRole.CR);
        otherCr = saveUser("other-cr@test.local", "Other CR", UserRole.CR);
        worker = saveUser("qr-worker@test.local", "Worker", UserRole.MAINTENANCE_WORKER);
        saveUser("qr-admin@test.local", "Admin", UserRole.ADMIN);
        room205 = classroomRepository.findByCode("205").orElseThrow();
        room206 = classroomRepository.findByCode("206").orElseThrow();
        assign(assignedCr, room205);
        activeToken = classroomQrRepository
                .findFirstByClassroom_IdAndRevokedAtIsNullOrderByCreatedAtDesc(room205.getId())
                .orElseThrow()
                .getToken();
    }

    @Test
    void unauthenticatedQrScanIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/classrooms/by-qr/" + activeToken))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.password").doesNotExist());
    }

    @Test
    void unauthorizedCrScanningValidQrIsForbidden() throws Exception {
        mockMvc.perform(get("/api/classrooms/by-qr/" + activeToken).session(login("other-cr@test.local")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").doesNotExist());
    }

    @Test
    void authorizedCrScanningAssignedQrReceivesClassroomWithoutSecrets() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/classrooms/by-qr/" + activeToken).session(login("assigned-cr@test.local")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(String.valueOf(room205.getId())))
                .andExpect(jsonPath("$.code").value("205"))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andExpect(jsonPath("$.token").doesNotExist())
                .andReturn();
        assertThat(result.getResponse().getContentAsString()).doesNotContain(PASSWORD);
    }

    @Test
    void crCannotReadAnotherClassroomById() throws Exception {
        mockMvc.perform(get("/api/classrooms/" + room206.getId()).session(login("assigned-cr@test.local")))
                .andExpect(status().isForbidden());
    }

    @Test
    void classroomCodeIsNotAQrCredential() throws Exception {
        mockMvc.perform(get("/api/classrooms/by-qr/205").session(login("assigned-cr@test.local")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("qr_not_found"));
    }

    @Test
    void revokedQrCannotBeUsed() throws Exception {
        MockHttpSession adminSession = login("qr-admin@test.local");
        mockMvc.perform(post("/api/admin/classrooms/" + room205.getId() + "/qr/revoke")
                        .with(csrf())
                        .session(adminSession))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/classrooms/by-qr/" + activeToken).session(login("assigned-cr@test.local")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("qr_revoked"));
    }

    @Test
    void workerCannotUseQrAccess() throws Exception {
        mockMvc.perform(get("/api/classrooms/by-qr/" + activeToken).session(login("qr-worker@test.local")))
                .andExpect(status().isForbidden());
    }

    @Test
    void crCannotCreateClassroom() throws Exception {
        mockMvc.perform(post("/api/admin/classrooms")
                        .with(csrf())
                        .session(login("assigned-cr@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"999\",\"label\":\"Should fail\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void crCannotFileTicketForUnassignedClassroom() throws Exception {
        mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .session(login("assigned-cr@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classroomId\":\""
                                + room206.getId()
                                + "\",\"category\":\"FURNITURE\",\"priority\":\"MEDIUM\",\"description\":\"Not my room\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void administratorCannotDeleteClassroomWithTicketHistory() throws Exception {
        mockMvc.perform(post("/api/tickets").with(csrf()).session(login("assigned-cr@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"classroomId":"%s","category":"FURNITURE","priority":"LOW","description":"Broken chair"}
                                """.formatted(room205.getId())))
                .andExpect(status().isCreated());
        String path = "/api/admin/classrooms/" + room205.getId();
        MockHttpSession adminSession = login("qr-admin@test.local");
        mockMvc.perform(delete(path).session(adminSession).with(csrf()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("classroom_has_tickets"));
        mockMvc.perform(get(path).session(adminSession)).andExpect(status().isOk());
    }

    @Test
    void crCannotReadAnotherClassroomsTicket() throws Exception {
        assign(otherCr, room206);
        MvcResult created = mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .session(login("other-cr@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classroomId\":\""
                                + room206.getId()
                                + "\",\"category\":\"FURNITURE\",\"priority\":\"LOW\",\"description\":\"Chair\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String ticketId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(get("/api/tickets/" + ticketId).session(login("assigned-cr@test.local")))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanCreateClassroomAndQrHasNoPassword() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/admin/classrooms")
                        .with(csrf())
                        .session(login("qr-admin@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"310\",\"label\":\"Lab 310\",\"active\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value("310"))
                .andExpect(jsonPath("$.qr.token").isString())
                .andExpect(jsonPath("$.qr.scanUrl").value(containsString("/report/")))
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andReturn();
        String body = result.getResponse().getContentAsString();
        assertThat(body).doesNotContain(PASSWORD);
        assertThat(body).doesNotContain("password_hash");
    }

    @Test
    void inactiveClassroomRejectsQrAccess() throws Exception {
        mockMvc.perform(patch("/api/admin/classrooms/" + room205.getId())
                        .with(csrf())
                        .session(login("qr-admin@test.local"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/classrooms/by-qr/" + activeToken).session(login("assigned-cr@test.local")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("classroom_inactive"));
    }

    @Test
    void qrRotateInvalidatesPreviousToken() throws Exception {
        MvcResult rotated = mockMvc.perform(post("/api/admin/classrooms/" + room205.getId() + "/qr")
                        .with(csrf())
                        .session(login("qr-admin@test.local")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString())
                .andReturn();
        String newToken = objectMapper.readTree(rotated.getResponse().getContentAsString()).get("token").asText();
        mockMvc.perform(get("/api/classrooms/by-qr/" + activeToken).session(login("assigned-cr@test.local")))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/classrooms/by-qr/" + newToken).session(login("assigned-cr@test.local")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("205"));
    }

    @Test
    void startupQrEnsureDoesNotUndoRevoke() throws Exception {
        mockMvc.perform(post("/api/admin/classrooms/" + room205.getId() + "/qr/revoke")
                        .with(csrf())
                        .session(login("qr-admin@test.local")))
                .andExpect(status().isNoContent());
        adminClassroomService.ensureQrForAllClassrooms();
        assertThat(classroomQrRepository.findFirstByClassroom_IdAndRevokedAtIsNullOrderByCreatedAtDesc(room205.getId()))
                .isEmpty();
        mockMvc.perform(get("/api/classrooms/by-qr/" + activeToken).session(login("assigned-cr@test.local")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("qr_revoked"));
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
