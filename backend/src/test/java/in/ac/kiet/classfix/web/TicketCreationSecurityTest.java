package in.ac.kiet.classfix.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ac.kiet.classfix.domain.Asset;
import in.ac.kiet.classfix.domain.AssetStatus;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.CrClassroomAssignment;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketEvent;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.AssetRepository;
import in.ac.kiet.classfix.repository.ClassroomRepository;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.TicketEventRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import java.util.List;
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
class TicketCreationSecurityTest {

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
    private AssetRepository assetRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User cr;
    private User otherCr;
    private User worker;
    private Classroom room205;
    private Classroom room206;
    private Asset room205Asset;
    private Asset room206Asset;

    @BeforeEach
    void setUp() {
        cr = saveUser("tc-cr@test.local", "Authorized CR", UserRole.CR);
        otherCr = saveUser("tc-other-cr@test.local", "Other CR", UserRole.CR);
        worker = saveUser("tc-worker@test.local", "Worker", UserRole.MAINTENANCE_WORKER);

        room205 = classroomRepository.findByCode("205").orElseThrow();
        room206 = classroomRepository.findByCode("206").orElseThrow();

        assign(cr, room205);
        assign(otherCr, room206);

        room205Asset = assetRepository
                .findByClassroom_IdAndStatusOrderByIdentifierAsc(room205.getId(), AssetStatus.ACTIVE)
                .stream()
                .findFirst()
                .orElseGet(() -> {
                    Asset a = new Asset();
                    a.setClassroom(room205);
                    a.setAssetType("AC");
                    a.setIdentifier("AC-205-TEST");
                    a.setStatus(AssetStatus.ACTIVE);
                    return assetRepository.save(a);
                });

        room206Asset = assetRepository
                .findByClassroom_IdAndStatusOrderByIdentifierAsc(room206.getId(), AssetStatus.ACTIVE)
                .stream()
                .findFirst()
                .orElseGet(() -> {
                    Asset a = new Asset();
                    a.setClassroom(room206);
                    a.setAssetType("AC");
                    a.setIdentifier("AC-206-TEST");
                    a.setStatus(AssetStatus.ACTIVE);
                    return assetRepository.save(a);
                });
    }

    @Test
    void authorizedCrSubmitsTicketWithSubmittedInitialStatusAndEventHistory() throws Exception {
        MockHttpSession session = login("tc-cr@test.local");

        MvcResult result = mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classroomId\":\""
                                + room205.getId()
                                + "\",\"category\":\"SMART_BOARD\",\"priority\":\"HIGH\",\"description\":\"Screen flickering\",\"channel\":\"STANDARD\",\"assetId\":\""
                                + room205Asset.getId()
                                + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.category").value("SMART_BOARD"))
                .andExpect(jsonPath("$.priority").value("HIGH"))
                .andExpect(jsonPath("$.classroomCode").value("205"))
                .andExpect(jsonPath("$.assetId").value(String.valueOf(room205Asset.getId())))
                .andExpect(jsonPath("$.assetIdentifier").value(room205Asset.getIdentifier()))
                .andExpect(jsonPath("$.departmentName").isString())
                .andExpect(jsonPath("$.programName").isString())
                .andExpect(jsonPath("$.sectionName").value("A"))
                .andReturn();

        String ticketId = objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();
        Ticket ticket = ticketRepository.findById(Long.valueOf(ticketId)).orElseThrow();
        assertThat(ticket.getStatus()).isEqualTo(TicketStatus.SUBMITTED);
        assertThat(ticket.getReporter().getId()).isEqualTo(cr.getId());
        assertThat(ticket.getAsset().getId()).isEqualTo(room205Asset.getId());

        List<TicketEvent> events = ticketEventRepository.findWithActorByTicketId(ticket.getId());
        assertThat(events).hasSize(1);
        assertThat(events.getFirst().getToStatus()).isEqualTo(TicketStatus.SUBMITTED);
        assertThat(events.getFirst().getActor().getId()).isEqualTo(cr.getId());
        assertThat(events.getFirst().getNote()).isEqualTo("Report submitted");
    }

    @Test
    void crCannotLinkAssetFromDifferentClassroom() throws Exception {
        MockHttpSession session = login("tc-cr@test.local");

        mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classroomId\":\""
                                + room205.getId()
                                + "\",\"category\":\"AC\",\"priority\":\"LOW\",\"description\":\"Cooling issue\",\"assetId\":\""
                                + room206Asset.getId()
                                + "\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void crCannotSubmitTicketForUnassignedClassroom() throws Exception {
        MockHttpSession session = login("tc-cr@test.local");

        mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classroomId\":\""
                                + room206.getId()
                                + "\",\"category\":\"FAN\",\"priority\":\"MEDIUM\",\"description\":\"Fan not working\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void unauthenticatedCallerCannotSubmitTicket() throws Exception {
        mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classroomId\":\""
                                + room205.getId()
                                + "\",\"category\":\"FAN\",\"priority\":\"MEDIUM\",\"description\":\"Fan not working\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void workerCannotSubmitTicket() throws Exception {
        MockHttpSession session = login("tc-worker@test.local");

        mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classroomId\":\""
                                + room205.getId()
                                + "\",\"category\":\"FAN\",\"priority\":\"MEDIUM\",\"description\":\"Fan not working\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void invalidCategoryIsRejected() throws Exception {
        MockHttpSession session = login("tc-cr@test.local");

        mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classroomId\":\""
                                + room205.getId()
                                + "\",\"category\":\"NON_EXISTENT\",\"priority\":\"LOW\",\"description\":\"Broken\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void duplicateSubmissionWithinTwoMinutesIsRejectedWithConflict() throws Exception {
        MockHttpSession session = login("tc-cr@test.local");

        String body = "{\"classroomId\":\""
                + room205.getId()
                + "\",\"category\":\"LIGHT\",\"priority\":\"MEDIUM\",\"description\":\"Tube light flickering near door\"}";

        mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated());

        // Submitting the exact same issue again immediately triggers 409 Conflict
        mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isConflict());
    }

    @Test
    void getCategoriesListsAllStandardCategories() throws Exception {
        MockHttpSession session = login("tc-cr@test.local");

        mockMvc.perform(get("/api/tickets/categories").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].code", hasItem("AC")))
                .andExpect(jsonPath("$[*].code", hasItem("FAN")))
                .andExpect(jsonPath("$[*].code", hasItem("SMART_BOARD")))
                .andExpect(jsonPath("$[*].code", hasItem("PROJECTOR")))
                .andExpect(jsonPath("$[*].code", hasItem("TABLE_SWITCH")))
                .andExpect(jsonPath("$[*].code", hasItem("LIGHT")))
                .andExpect(jsonPath("$[*].code", hasItem("FURNITURE")))
                .andExpect(jsonPath("$[*].code", hasItem("ELECTRICAL")))
                .andExpect(jsonPath("$[*].code", hasItem("OTHER")));
    }

    @Test
    void getClassroomAssetsReturnsActiveAssetsForAssignedClassroom() throws Exception {
        MockHttpSession session = login("tc-cr@test.local");

        mockMvc.perform(get("/api/classrooms/" + room205.getId() + "/assets").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(String.valueOf(room205Asset.getId()))));

        // CR cannot fetch assets for unassigned room
        mockMvc.perform(get("/api/classrooms/" + room206.getId() + "/assets").session(session))
                .andExpect(status().isForbidden());
    }

    @Test
    void photoAttachmentUploadSucceedsForAuthorizedReporter() throws Exception {
        MockHttpSession session = login("tc-cr@test.local");

        MvcResult result = mockMvc.perform(post("/api/tickets")
                        .with(csrf())
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"classroomId\":\""
                                + room205.getId()
                                + "\",\"category\":\"AC\",\"priority\":\"HIGH\",\"description\":\"AC leaking water\"}"))
                .andExpect(status().isCreated())
                .andReturn();

        String ticketId = objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asText();

        MockMultipartFile imageFile = new MockMultipartFile(
                "file", "leak.png", "image/png", new byte[] {1, 2, 3, 4});

        MvcResult upload = mockMvc.perform(multipart("/api/tickets/" + ticketId + "/attachments")
                        .file(imageFile)
                        .with(csrf())
                        .session(session))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.originalFilename").value("leak.png"))
                .andExpect(jsonPath("$.contentType").value("image/png"))
                .andReturn();

        String photoUrl = objectMapper.readTree(upload.getResponse().getContentAsString()).get("url").asText();
        mockMvc.perform(get("/api/tickets/" + ticketId).session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attachments[0].url").value(photoUrl));
        mockMvc.perform(head(photoUrl).session(session))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_PNG));
        mockMvc.perform(get(photoUrl).session(session))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_PNG))
                .andExpect(content().bytes(imageFile.getBytes()));

        User admin = saveUser("tc-attachments-admin@test.local", "Attachment Admin", UserRole.ADMIN);
        mockMvc.perform(get(photoUrl).session(login(admin.getEmail())))
                .andExpect(status().isOk())
                .andExpect(content().bytes(imageFile.getBytes()));
        mockMvc.perform(get(photoUrl).session(login(otherCr.getEmail())))
                .andExpect(status().isForbidden());

        // Non-image file is rejected
        MockMultipartFile badFile = new MockMultipartFile(
                "file", "script.sh", "application/x-sh", new byte[] {1, 2});

        mockMvc.perform(multipart("/api/tickets/" + ticketId + "/attachments")
                        .file(badFile)
                        .with(csrf())
                        .session(session))
                .andExpect(status().isBadRequest());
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
