package in.ac.kiet.classfix.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.ClassroomRepository;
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
class AdminSecurityTest {

    private static final String PASSWORD = "correct-horse-battery";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ClassroomRepository classroomRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User adminUser;
    private User crUser;
    private User workerUser;
    private Classroom classroom;

    @BeforeEach
    void setUp() {
        adminUser = saveUser("sec-admin@test.local", "Admin Alpha", UserRole.ADMIN);
        crUser = saveUser("sec-cr@test.local", "CR Beta", UserRole.CR);
        workerUser = saveUser("sec-worker@test.local", "Worker Gamma", UserRole.MAINTENANCE_WORKER);
        classroom = classroomRepository.findByCode("205").orElseThrow();
    }

    @Test
    void coordinatorCreatesClassroomWithNewSectionAndCr() throws Exception {
        workerUser.setMaintenanceCoordinator(true);
        MockHttpSession session = login(workerUser.getEmail(), PASSWORD);
        String programs = mockMvc.perform(get("/api/admin/classrooms/programs").session(session))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String programId = objectMapper.readTree(programs).get(0).get("id").asText();

        mockMvc.perform(post("/api/admin/classrooms/setup").session(session).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "code": "SETUP-210",
                                  "label": "Classroom 210",
                                  "newSection": {"programId": %s, "yearLabel": "Second Year", "name": "Setup Section"},
                                  "newCr": {"displayName": "New Classroom CR", "email": "setup-cr@test.local", "password": "SetupPassword123"}
                                }
                                """.formatted(programId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sectionAssignments[0].sectionName").value("Setup Section"))
                .andExpect(jsonPath("$.classRepresentatives[0].email").value("setup-cr@test.local"));

        MockHttpSession crSession = login("setup-cr@test.local", "SetupPassword123");
        mockMvc.perform(get("/api/classrooms").session(crSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].code").value("SETUP-210"));
    }

    @Test
    void coordinatorCreatesProgramSectionAndTwoClassRepresentativesTogether() throws Exception {
        workerUser.setMaintenanceCoordinator(true);
        MockHttpSession coordinatorSession = login(workerUser.getEmail(), PASSWORD);
        MockHttpSession crSession = login(crUser.getEmail(), PASSWORD);
        String departments = mockMvc.perform(get("/api/admin/classrooms/departments").session(coordinatorSession))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String departmentId = objectMapper.readTree(departments).get(0).get("id").asText();
        String setup = """
                {
                  "code": "SETUP-TWO",
                  "label": "Classroom for two CRs",
                  "newSection": {
                    "newProgram": {"departmentId": %s, "code": "NEW-PROG", "name": "New Program"},
                    "yearLabel": "First Year",
                    "name": "A"
                  },
                  "newCrs": [
                    {"displayName": "First CR", "email": "setup-one@test.local", "password": "SetupPassword123"},
                    {"displayName": "Second CR", "email": "setup-two@test.local", "password": "SetupPassword456"}
                  ]
                }
                """.formatted(departmentId);
        mockMvc.perform(get("/api/admin/classrooms/departments").session(crSession))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/classrooms/setup").session(crSession).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(setup))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/classrooms/setup").session(coordinatorSession).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(setup))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sectionAssignments[0].programCode").value("NEW-PROG"))
                .andExpect(jsonPath("$.classRepresentatives.length()").value(2))
                .andExpect(jsonPath("$.classRepresentatives[*].email", hasItem("setup-one@test.local")))
                .andExpect(jsonPath("$.classRepresentatives[*].email", hasItem("setup-two@test.local")));

        mockMvc.perform(get("/api/admin/classrooms/programs").session(coordinatorSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].code", hasItem("NEW-PROG")));
        for (String[] credentials : new String[][] {
                {"setup-one@test.local", "SetupPassword123"}, {"setup-two@test.local", "SetupPassword456"}}) {
            mockMvc.perform(get("/api/classrooms").session(login(credentials[0], credentials[1])))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[0].code").value("SETUP-TWO"));
        }
    }

    @Test
    void onlyAdministratorCanDeleteUnusedClassroomWithSetupRecords() throws Exception {
        MockHttpSession adminSession = login(adminUser.getEmail(), PASSWORD);
        String created = mockMvc.perform(post("/api/admin/classrooms").session(adminSession).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"REMOVE-210\",\"label\":\"Accidental room\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.qr.token").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        String path = "/api/admin/classrooms/" + objectMapper.readTree(created).get("id").asText();
        mockMvc.perform(post(path + "/crs").session(adminSession).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userId\":" + crUser.getId() + "}"))
                .andExpect(status().isOk());
        mockMvc.perform(post(path + "/assets").session(adminSession).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"assetType\":\"PROJECTOR\",\"identifier\":\"REMOVE-PROJECTOR\"}"))
                .andExpect(status().isOk());

        workerUser.setMaintenanceCoordinator(true);
        MockHttpSession coordinatorSession = login(workerUser.getEmail(), PASSWORD);
        mockMvc.perform(delete(path).session(coordinatorSession).with(csrf()))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete(path).session(adminSession).with(csrf()))
                .andExpect(status().isNoContent());
        classroomRepository.flush();
        mockMvc.perform(get(path).session(adminSession)).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/admin/users/" + crUser.getId()).session(adminSession))
                .andExpect(status().isOk());
    }

    @Test
    void unauthenticatedAdminEndpointsAreUnauthorized() throws Exception {
        mockMvc.perform(get("/api/admin/overview")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/users")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/assets")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/audit-logs")).andExpect(status().isUnauthorized());
    }

    @Test
    void crAndWorkerCannotAccessAdminEndpoints() throws Exception {
        MockHttpSession crSession = login(crUser.getEmail(), PASSWORD);
        mockMvc.perform(get("/api/admin/overview").session(crSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/users").session(crSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/assets").session(crSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/audit-logs").session(crSession)).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/users")
                        .with(csrf())
                        .session(crSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"hack@test.local\",\"displayName\":\"Hacker\",\"role\":\"ADMIN\",\"password\":\"secret1234\"}"))
                .andExpect(status().isForbidden());

        MockHttpSession workerSession = login(workerUser.getEmail(), PASSWORD);
        mockMvc.perform(get("/api/admin/overview").session(workerSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/users").session(workerSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/assets").session(workerSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/audit-logs").session(workerSession)).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/users")
                        .with(csrf())
                        .session(workerSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"hack2@test.local\",\"displayName\":\"Hacker 2\",\"role\":\"ADMIN\",\"password\":\"secret1234\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanViewOverviewWithMetrics() throws Exception {
        MockHttpSession session = login(adminUser.getEmail(), PASSWORD);

        mockMvc.perform(get("/api/admin/overview").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").isNumber())
                .andExpect(jsonPath("$.crUsers").isNumber())
                .andExpect(jsonPath("$.workerUsers").isNumber())
                .andExpect(jsonPath("$.adminUsers").isNumber())
                .andExpect(jsonPath("$.totalClassrooms").isNumber())
                .andExpect(jsonPath("$.totalAssets").isNumber())
                .andExpect(jsonPath("$.totalTickets").isNumber())
                .andExpect(jsonPath("$.recentAudits").isArray())
                .andExpect(jsonPath("$.recentTickets").isArray());
    }

    @Test
    void adminCanListAndFilterUsers() throws Exception {
        MockHttpSession session = login(adminUser.getEmail(), PASSWORD);

        // List all users
        mockMvc.perform(get("/api/admin/users").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].email", hasItem("sec-admin@test.local")))
                .andExpect(jsonPath("$[*].email", hasItem("sec-cr@test.local")))
                .andExpect(jsonPath("$[*].email", hasItem("sec-worker@test.local")));

        // Filter by role
        mockMvc.perform(get("/api/admin/users?role=CR").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].email", hasItem("sec-cr@test.local")))
                .andExpect(jsonPath("$[*].role", everyItem(is("CR"))));


        // Filter by search query
        mockMvc.perform(get("/api/admin/users?query=Gamma").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].email").value("sec-worker@test.local"));
    }

    @Test
    void adminCanCreateUserAndAssignRole() throws Exception {
        MockHttpSession session = login(adminUser.getEmail(), PASSWORD);

        // Valid creation
        mockMvc.perform(post("/api/admin/users")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"new-cr@test.local\",\"displayName\":\"New Student CR\",\"role\":\"CR\",\"password\":\"securePassword123\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("new-cr@test.local"))
                .andExpect(jsonPath("$.role").value("CR"))
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        // Can login with newly created credentials
        login("new-cr@test.local", "securePassword123");

        // Duplicate email fails with 409
        mockMvc.perform(post("/api/admin/users")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"new-cr@test.local\",\"displayName\":\"Another User\",\"role\":\"CR\",\"password\":\"securePassword123\"}"))
                .andExpect(status().isConflict());

        // Short password fails with 400
        mockMvc.perform(post("/api/admin/users")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"short-pw@test.local\",\"displayName\":\"Short PW\",\"role\":\"CR\",\"password\":\"123\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void adminCanUpdateUserAndStatus() throws Exception {
        MockHttpSession session = login(adminUser.getEmail(), PASSWORD);

        // Update display name and role
        mockMvc.perform(patch("/api/admin/users/" + workerUser.getId())
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayName\":\"Worker Gamma Senior\",\"role\":\"MAINTENANCE_WORKER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Worker Gamma Senior"));

        // Deactivate account
        mockMvc.perform(patch("/api/admin/users/" + workerUser.getId() + "/status")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"DISABLED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISABLED"));

        // Reactivate account
        mockMvc.perform(patch("/api/admin/users/" + workerUser.getId() + "/status")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));
    }

    @Test
    void adminCannotDeactivateOrDemoteSelf() throws Exception {
        MockHttpSession session = login(adminUser.getEmail(), PASSWORD);

        // Cannot deactivate own account
        mockMvc.perform(patch("/api/admin/users/" + adminUser.getId() + "/status")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"DISABLED\"}"))
                .andExpect(status().isBadRequest());

        // Cannot demote own role
        mockMvc.perform(patch("/api/admin/users/" + adminUser.getId())
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"CR\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void adminCanResetUserPassword() throws Exception {
        MockHttpSession session = login(adminUser.getEmail(), PASSWORD);

        // Reset password
        mockMvc.perform(post("/api/admin/users/" + crUser.getId() + "/reset-password")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\":\"BrandNewPassword999\"}"))
                .andExpect(status().isOk());

        // New password works
        login(crUser.getEmail(), "BrandNewPassword999");

        // Old password rejected
        mockMvc.perform(post("/api/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + crUser.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void adminCanListAssetsAcrossClassrooms() throws Exception {
        MockHttpSession session = login(adminUser.getEmail(), PASSWORD);

        mockMvc.perform(get("/api/admin/assets").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$[0].classroomCode").isString())
                .andExpect(jsonPath("$[0].identifier").isString());
    }

    @Test
    void adminCanListAuditLogs() throws Exception {
        MockHttpSession session = login(adminUser.getEmail(), PASSWORD);

        // Trigger an audited action (creating a user)
        mockMvc.perform(post("/api/admin/users")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"audit-test@test.local\",\"displayName\":\"Audit User\",\"role\":\"CR\",\"password\":\"securePassword123\"}"))
                .andExpect(status().isCreated());

        // List audit logs
        mockMvc.perform(get("/api/admin/audit-logs").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$[*].action", hasItem("USER_CREATED")));

        mockMvc.perform(get("/api/admin/audit-logs").session(session)
                        .param("page", "0").param("size", "1").param("action", "USER_CREATED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].action").value("USER_CREATED"))
                .andExpect(jsonPath("$.totalElements").isNumber())
                .andExpect(jsonPath("$.number").value(0))
                .andExpect(jsonPath("$.size").value(1));
    }

    private MockHttpSession login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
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
