package in.ac.kiet.classfix.web;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import in.ac.kiet.classfix.config.SecurityConfig;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.security.ClassFixUserDetailsService;
import in.ac.kiet.classfix.security.DisabledAccountFilter;
import in.ac.kiet.classfix.security.LoginRateLimitFilter;
import java.sql.Connection;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = HealthController.class)
@AutoConfigureMockMvc
@Import({
    SecurityConfig.class,
    LoginRateLimitFilter.class,
    DisabledAccountFilter.class,
    ClassFixUserDetailsService.class
})
@TestPropertySource(properties = "classfix.cors.origins=http://localhost:3000")
class HealthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private DataSource dataSource;

    @MockitoBean
    private UserRepository userRepository;

    @Test
    void healthIsPublicAndReportsDatabaseUp() throws Exception {
        Connection connection = mock(Connection.class);
        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.isValid(2)).thenReturn(true);

        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.service").value("classfix-backend"))
                .andExpect(jsonPath("$.database").value("UP"));
    }

    @Test
    void healthReportsDegradedWhenDatabaseIsDown() throws Exception {
        when(dataSource.getConnection()).thenThrow(new RuntimeException("connection refused"));

        mockMvc.perform(get("/api/health"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.status").value("DEGRADED"))
                .andExpect(jsonPath("$.database").value("DOWN"));
    }

    @Test
    void unknownApiRequiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/not-implemented")).andExpect(status().isUnauthorized());
    }

    @Test
    void openApiIsNotPublic() throws Exception {
        mockMvc.perform(get("/v3/api-docs")).andExpect(status().isUnauthorized());
    }
}
