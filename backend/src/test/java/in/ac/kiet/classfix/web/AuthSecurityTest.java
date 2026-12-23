package in.ac.kiet.classfix.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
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
class AuthSecurityTest {

    private static final String PASSWORD = "correct-horse-battery";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private User cr;
    private User worker;
    private User admin;
    private User disabled;

    @BeforeEach
    void setUp() {
        cr = saveUser("cr@test.local", "CR User", UserRole.CR, UserStatus.ACTIVE);
        worker = saveUser("worker@test.local", "Worker User", UserRole.MAINTENANCE_WORKER, UserStatus.ACTIVE);
        admin = saveUser("admin@test.local", "Admin User", UserRole.ADMIN, UserStatus.ACTIVE);
        disabled = saveUser("disabled@test.local", "Disabled User", UserRole.CR, UserStatus.DISABLED);
    }

    @Test
    void meRequiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void loginRejectsBadPasswordWithGenericError() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"cr@test.local\",\"password\":\"wrong-password\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("invalid_credentials"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void loginRejectsDisabledAccountWithGenericError() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"disabled@test.local\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("invalid_credentials"));
    }

    @Test
    void loginRequiresCsrf() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"cr@test.local\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void loginThenMeReturnsProfileWithoutSecret() throws Exception {
        MockHttpSession session = login("cr@test.local");
        mockMvc.perform(get("/api/auth/me").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("cr@test.local"))
                .andExpect(jsonPath("$.role").value("CR"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andExpect(jsonPath("$.password").doesNotExist());
    }

    @Test
    void logoutInvalidatesSession() throws Exception {
        MockHttpSession session = login("cr@test.local");
        mockMvc.perform(post("/api/auth/logout").with(csrf()).session(session)).andExpect(status().isNoContent());
        mockMvc.perform(get("/api/auth/me").session(session)).andExpect(status().isUnauthorized());
    }

    @Test
    void crCannotListUsers() throws Exception {
        MockHttpSession session = login("cr@test.local");
        mockMvc.perform(get("/api/admin/users").session(session)).andExpect(status().isForbidden());
    }

    @Test
    void workerCannotListUsers() throws Exception {
        MockHttpSession session = login("worker@test.local");
        mockMvc.perform(get("/api/admin/users").session(session)).andExpect(status().isForbidden());
    }

    @Test
    void coordinatorPermissionsFollowDesignationOnExistingSessions() throws Exception {
        MockHttpSession workerSession = login("worker@test.local");
        worker.setMaintenanceCoordinator(true);
        userRepository.saveAndFlush(worker);

        mockMvc.perform(get("/api/auth/me").session(workerSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("MAINTENANCE_WORKER"))
                .andExpect(jsonPath("$.maintenanceCoordinator").value(true));
        mockMvc.perform(get("/api/admin/overview").session(workerSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/audit-logs").session(workerSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/classrooms").session(workerSession)).andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/classrooms/assignable-crs").session(workerSession)).andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/assets").session(workerSession)).andExpect(status().isOk());
        mockMvc.perform(get("/api/tickets").session(workerSession)).andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/users").session(workerSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/users").param("role", "MAINTENANCE_WORKER").session(workerSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].role").value(org.hamcrest.Matchers.everyItem(
                        org.hamcrest.Matchers.is("MAINTENANCE_WORKER"))));
        mockMvc.perform(get("/api/admin/users/" + admin.getId()).session(workerSession))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/admin/users/" + cr.getId() + "/status")
                        .with(csrf())
                        .session(workerSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"DISABLED\"}"))
                .andExpect(status().isForbidden());

        User technician = saveUser("tech@test.local", "Technician", UserRole.MAINTENANCE_WORKER, UserStatus.ACTIVE);
        mockMvc.perform(patch("/api/admin/users/" + technician.getId())
                        .with(csrf())
                        .session(workerSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"workerAvailability\":\"UNAVAILABLE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workerAvailability").value("UNAVAILABLE"));
        for (String payload : new String[] { "{\"role\":\"ADMIN\"}", "{\"maintenanceCoordinator\":true}" }) {
            mockMvc.perform(patch("/api/admin/users/" + technician.getId())
                            .with(csrf())
                            .session(workerSession)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(payload))
                    .andExpect(status().isForbidden());
        }

        MockHttpSession coordinatorSession = login("worker@test.local");
        worker.setMaintenanceCoordinator(false);
        userRepository.saveAndFlush(worker);

        mockMvc.perform(get("/api/auth/me").session(coordinatorSession))
                .andExpect(jsonPath("$.maintenanceCoordinator").value(false));
        mockMvc.perform(get("/api/admin/users").param("role", "MAINTENANCE_WORKER").session(coordinatorSession)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/tickets").session(coordinatorSession)).andExpect(status().isForbidden());
    }

    @Test
    void anonymousCannotListUsers() throws Exception {
        mockMvc.perform(get("/api/admin/users")).andExpect(status().isUnauthorized());
    }

    @Test
    void adminCanListUsersWithoutPasswordHashes() throws Exception {
        MockHttpSession session = login("admin@test.local");
        MvcResult result = mockMvc.perform(get("/api/admin/users").session(session))
                .andExpect(status().isOk())
                .andReturn();
        String body = result.getResponse().getContentAsString();
        assertThat(body).doesNotContain("password");
        assertThat(body).contains("cr@test.local");
    }

    @Test
    void crCannotDisableUsers() throws Exception {
        MockHttpSession session = login("cr@test.local");
        mockMvc.perform(patch("/api/admin/users/" + worker.getId() + "/status")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"DISABLED\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void workerCannotDisableUsers() throws Exception {
        MockHttpSession session = login("worker@test.local");
        mockMvc.perform(patch("/api/admin/users/" + cr.getId() + "/status")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"DISABLED\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanDisableAccountAndExistingSessionIsRejected() throws Exception {
        MockHttpSession crSession = login("cr@test.local");
        mockMvc.perform(get("/api/auth/me").session(crSession)).andExpect(status().isOk());

        MockHttpSession adminSession = login("admin@test.local");
        mockMvc.perform(patch("/api/admin/users/" + cr.getId() + "/status")
                        .with(csrf())
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"DISABLED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISABLED"));

        mockMvc.perform(get("/api/auth/me").session(crSession)).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"cr@test.local\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void eachRoleCanReadOwnProfile() throws Exception {
        mockMvc.perform(get("/api/auth/me").session(login("cr@test.local")))
                .andExpect(jsonPath("$.role").value("CR"));
        mockMvc.perform(get("/api/auth/me").session(login("worker@test.local")))
                .andExpect(jsonPath("$.role").value("MAINTENANCE_WORKER"));
        mockMvc.perform(get("/api/auth/me").session(login("admin@test.local")))
                .andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void seededCrMeIncludesClassroomFromAssignments() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"cr.a@classfix.local\",\"password\":\"ClassFixDevOnly1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedClassroomIds").isArray())
                .andExpect(jsonPath("$.assignedClassroomIds.length()").value(1))
                .andReturn();
        assertThat(result.getResponse().getContentAsString()).doesNotContain("passwordHash");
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

    private User saveUser(String email, String name, UserRole role, UserStatus status) {
        User user = new User();
        user.setEmail(email);
        user.setDisplayName(name);
        user.setRole(role);
        user.setStatus(status);
        user.setPasswordHash(passwordEncoder.encode(PASSWORD));
        return userRepository.save(user);
    }
}
