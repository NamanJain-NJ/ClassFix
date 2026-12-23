package in.ac.kiet.classfix.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.CrClassroomAssignment;
import in.ac.kiet.classfix.domain.Notification;
import in.ac.kiet.classfix.domain.NotificationType;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketChannel;
import in.ac.kiet.classfix.domain.TicketPriority;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.ClassroomRepository;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.NotificationRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.service.NotificationService;
import java.time.Instant;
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
class NotificationSecurityTest {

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
    private NotificationRepository notificationRepository;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private User crUser;
    private User otherCrUser;
    private User workerUser;
    private User adminUser;
    private Classroom classroom;
    private Ticket sampleTicket;

    @BeforeEach
    void setUp() {
        crUser = saveUser("notif-cr@test.local", "CR User", UserRole.CR);
        otherCrUser = saveUser("notif-othercr@test.local", "Other CR", UserRole.CR);
        workerUser = saveUser("notif-worker@test.local", "Maintenance Worker", UserRole.MAINTENANCE_WORKER);
        adminUser = saveUser("notif-admin@test.local", "Admin User", UserRole.ADMIN);

        classroom = new Classroom();
        classroom.setCode("NOTIF-101");
        classroom.setLabel("Notification Test Room");
        classroom.setActive(true);
        classroomRepository.save(classroom);

        CrClassroomAssignment assignment = new CrClassroomAssignment();
        assignment.setUser(crUser);
        assignment.setClassroom(classroom);
        crClassroomAssignmentRepository.save(assignment);

        sampleTicket = new Ticket();
        sampleTicket.setClassroom(classroom);
        sampleTicket.setReporter(crUser);
        sampleTicket.setCategory("Smart Board");
        sampleTicket.setDescription("Projector display flickering");
        sampleTicket.setPriority(TicketPriority.MEDIUM);
        sampleTicket.setChannel(TicketChannel.STANDARD);
        sampleTicket.setStatus(TicketStatus.SUBMITTED);
        ticketRepository.save(sampleTicket);
    }

    @Test
    void unauthenticatedRequestsAreRejected() throws Exception {
        mockMvc.perform(get("/api/notifications")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/notifications/unread-count")).andExpect(status().isUnauthorized());
        mockMvc.perform(patch("/api/notifications/1/read").with(csrf())).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/notifications/mark-all-read").with(csrf())).andExpect(status().isUnauthorized());
    }

    @Test
    void userCanFetchTheirNotificationsAndFilterByUnread() throws Exception {
        // Create 1 unread notification and 1 read notification for crUser
        Notification n1 = new Notification(crUser, NotificationType.TICKET_SUBMITTED.name(),
                "Ticket Submitted: #" + sampleTicket.getId(), "Report received", sampleTicket);
        notificationRepository.save(n1);

        Notification n2 = new Notification(crUser, NotificationType.TICKET_ASSIGNED.name(),
                "Technician Assigned: #" + sampleTicket.getId(), "Worker assigned", sampleTicket);
        n2.setReadAt(Instant.now());
        notificationRepository.save(n2);

        MockHttpSession session = login(crUser.getEmail(), PASSWORD);

        // Fetch all notifications
        mockMvc.perform(get("/api/notifications").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].classroomCode").value("NOTIF-101"))
                .andExpect(jsonPath("$[*].title", hasItem("Ticket Submitted: #" + sampleTicket.getId())))
                .andExpect(jsonPath("$[*].title", hasItem("Technician Assigned: #" + sampleTicket.getId())));

        // Fetch unread only
        mockMvc.perform(get("/api/notifications?unreadOnly=true").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("Ticket Submitted: #" + sampleTicket.getId()))
                .andExpect(jsonPath("$[0].read").value(false));

        // Fetch unread count
        mockMvc.perform(get("/api/notifications/unread-count").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(1));
    }

    @Test
    void notificationsAreStrictlyIsolatedBetweenRecipients() throws Exception {
        Notification crNotif = new Notification(crUser, NotificationType.TICKET_SUBMITTED.name(),
                "CR Specific Notification", "Only for CR", sampleTicket);
        notificationRepository.save(crNotif);

        Notification otherNotif = new Notification(otherCrUser, NotificationType.TICKET_SUBMITTED.name(),
                "Other CR Specific Notification", "Only for Other CR", sampleTicket);
        notificationRepository.save(otherNotif);

        MockHttpSession crSession = login(crUser.getEmail(), PASSWORD);
        mockMvc.perform(get("/api/notifications").session(crSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].title", hasItem("CR Specific Notification")))
                .andExpect(jsonPath("$[*].title", not(hasItem("Other CR Specific Notification"))));

        MockHttpSession otherSession = login(otherCrUser.getEmail(), PASSWORD);
        mockMvc.perform(get("/api/notifications").session(otherSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].title", hasItem("Other CR Specific Notification")))
                .andExpect(jsonPath("$[*].title", not(hasItem("CR Specific Notification"))));
    }

    @Test
    void userCannotMarkAnotherUsersNotificationAsRead() throws Exception {
        Notification crNotif = new Notification(crUser, NotificationType.TICKET_SUBMITTED.name(),
                "CR Notification", "CR info", sampleTicket);
        notificationRepository.save(crNotif);

        MockHttpSession otherSession = login(otherCrUser.getEmail(), PASSWORD);

        // Attempt to mark another user's notification as read -> 403 Forbidden
        mockMvc.perform(patch("/api/notifications/" + crNotif.getId() + "/read")
                        .with(csrf())
                        .session(otherSession))
                .andExpect(status().isForbidden());
    }

    @Test
    void userCanMarkOwnNotificationAsRead() throws Exception {
        Notification crNotif = new Notification(crUser, NotificationType.TICKET_SUBMITTED.name(),
                "CR Notification", "CR info", sampleTicket);
        notificationRepository.save(crNotif);

        MockHttpSession session = login(crUser.getEmail(), PASSWORD);

        mockMvc.perform(patch("/api/notifications/" + crNotif.getId() + "/read")
                        .with(csrf())
                        .session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(crNotif.getId()))
                .andExpect(jsonPath("$.read").value(true));

        // Verify unread count is now 0
        mockMvc.perform(get("/api/notifications/unread-count").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));
    }

    @Test
    void markingNonExistentNotificationReturns404() throws Exception {
        MockHttpSession session = login(crUser.getEmail(), PASSWORD);

        mockMvc.perform(patch("/api/notifications/9999999/read")
                        .with(csrf())
                        .session(session))
                .andExpect(status().isNotFound());
    }

    @Test
    void userCanMarkAllNotificationsAsRead() throws Exception {
        Notification n1 = new Notification(crUser, NotificationType.TICKET_SUBMITTED.name(), "N1", "M1", sampleTicket);
        Notification n2 = new Notification(crUser, NotificationType.TICKET_ASSIGNED.name(), "N2", "M2", sampleTicket);
        Notification n3 = new Notification(crUser, NotificationType.REPAIR_STARTED.name(), "N3", "M3", sampleTicket);
        notificationRepository.save(n1);
        notificationRepository.save(n2);
        notificationRepository.save(n3);

        MockHttpSession session = login(crUser.getEmail(), PASSWORD);

        mockMvc.perform(get("/api/notifications/unread-count").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(3));

        mockMvc.perform(post("/api/notifications/mark-all-read")
                        .with(csrf())
                        .session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.markedCount").value(3));

        mockMvc.perform(get("/api/notifications/unread-count").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));
    }

    @Test
    void ticketLifecycleEventsTriggerNotifications() {
        workerUser.setMaintenanceCoordinator(true);
        // 1. Ticket submitted
        notificationService.notifyTicketSubmitted(sampleTicket);
        assertThat(notificationRepository.countByRecipient_IdAndReadAtIsNull(crUser.getId())).isGreaterThanOrEqualTo(1);
        assertThat(notificationRepository.countByRecipient_IdAndReadAtIsNull(workerUser.getId())).isGreaterThanOrEqualTo(1);

        // 2. Ticket assigned
        notificationService.notifyTicketAssigned(sampleTicket, workerUser, adminUser);
        assertThat(notificationRepository.findByRecipientIdWithTicket(workerUser.getId()).stream()
                .anyMatch(n -> n.getType().equals(NotificationType.TICKET_ASSIGNED.name()))).isTrue();

        // 3. Repair started
        notificationService.notifyRepairStarted(sampleTicket, workerUser);
        assertThat(notificationRepository.findByRecipientIdWithTicket(crUser.getId()).stream()
                .anyMatch(n -> n.getType().equals(NotificationType.REPAIR_STARTED.name()))).isTrue();

        // 4. Ticket resolved (creates TICKET_RESOLVED and VERIFICATION_PENDING)
        notificationService.notifyTicketResolved(sampleTicket, workerUser, "Fixed display cable");
        assertThat(notificationRepository.findByRecipientIdWithTicket(crUser.getId()).stream()
                .anyMatch(n -> n.getType().equals(NotificationType.VERIFICATION_PENDING.name()))).isTrue();

        // 5. Ticket reopened
        notificationService.notifyTicketReopened(sampleTicket, crUser, "Still flickering", workerUser);
        assertThat(notificationRepository.findByRecipientIdWithTicket(workerUser.getId()).stream()
                .anyMatch(n -> n.getType().equals(NotificationType.TICKET_REOPENED.name()))).isTrue();

        // 6. Ticket escalated
        notificationService.notifyTicketEscalated(sampleTicket, workerUser, "Requires vendor replacement");
        assertThat(notificationRepository.findByRecipientIdWithTicket(adminUser.getId()).stream()
                .anyMatch(n -> n.getType().equals(NotificationType.TICKET_ESCALATED.name()))).isTrue();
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
