package in.ac.kiet.classfix.notification;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import in.ac.kiet.classfix.domain.Notification;
import in.ac.kiet.classfix.domain.NotificationType;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketAssignment;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.TicketAssignmentRepository;
import java.sql.Timestamp;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.task.TaskExecutor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;

class WhatsappAssignmentChannelTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final TicketAssignmentRepository assignments = mock(TicketAssignmentRepository.class);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final TaskExecutor deliveryExecutor = mock(TaskExecutor.class);
    private final WhatsappAssignmentChannel channel = new WhatsappAssignmentChannel(
            jdbc, mock(PlatformTransactionManager.class), assignments, events, deliveryExecutor,
            "AC" + "0".repeat(32), "test-token", "+12025550124", "HX" + "0".repeat(32));

    @Test
    void queuesTheCurrentCoordinatorAssignmentForAnOptedInTechnician() {
        Ticket ticket = mock(Ticket.class);
        when(ticket.getId()).thenReturn(12L);
        User technician = mock(User.class);
        when(technician.getId()).thenReturn(7L);
        when(technician.getRole()).thenReturn(UserRole.MAINTENANCE_WORKER);
        when(technician.getStatus()).thenReturn(UserStatus.ACTIVE);
        when(technician.isWhatsappOptIn()).thenReturn(true);
        when(technician.getWhatsappNumber()).thenReturn("+12025550123");
        User coordinator = mock(User.class);
        when(coordinator.canDispatchMaintenance()).thenReturn(true);
        TicketAssignment assignment = mock(TicketAssignment.class);
        when(assignment.getId()).thenReturn(44L);
        when(assignment.getWorker()).thenReturn(technician);
        when(assignment.getAssignedBy()).thenReturn(coordinator);
        when(assignments.findByTicket_IdAndEndedAtIsNull(12L)).thenReturn(Optional.of(assignment));

        channel.send(new Notification(technician, NotificationType.TICKET_ASSIGNED.name(), "Assigned", "New work", ticket));

        verify(jdbc).update(contains("insert into whatsapp_assignment_alerts"), eq(44L),
                eq("+12025550123"), any(Timestamp.class));
        verify(events).publishEvent(new TwilioAssignmentChannel.AssignmentAlertQueued("WHATSAPP", 44L));
        verifyNoInteractions(deliveryExecutor);
    }

    @Test
    void schedulesImmediateDeliveryAfterCommit() {
        channel.dispatchAfterCommit(new TwilioAssignmentChannel.AssignmentAlertQueued("WHATSAPP", 44L));

        verify(deliveryExecutor).execute(any(Runnable.class));
    }

    @Test
    void skipsTechniciansWhoHaveNotOptedIn() {
        User technician = new User();
        technician.setRole(UserRole.MAINTENANCE_WORKER);
        technician.setStatus(UserStatus.ACTIVE);
        technician.setWhatsappPreferences("+12025550123", false);

        channel.send(new Notification(technician, NotificationType.TICKET_ASSIGNED.name(), "Assigned", "New work", new Ticket()));

        verifyNoInteractions(jdbc, assignments, events, deliveryExecutor);
    }
}
