package in.ac.kiet.classfix.notification;

import in.ac.kiet.classfix.domain.Notification;
import in.ac.kiet.classfix.domain.NotificationType;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.TicketAssignmentRepository;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

abstract class TwilioAssignmentChannel implements NotificationChannel {
    private static final Logger log = LoggerFactory.getLogger(TwilioAssignmentChannel.class);
    private static final int MAX_ATTEMPTS = 5;
    private static final Set<TicketStatus> TERMINAL = Set.of(
            TicketStatus.CLOSED, TicketStatus.CANCELLED, TicketStatus.REJECTED, TicketStatus.VERIFIED);

    private final JdbcTemplate jdbc;
    private final TransactionTemplate transactions;
    private final TicketAssignmentRepository assignments;
    private final ApplicationEventPublisher events;
    private final TaskExecutor deliveryExecutor;
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final URI messagesUri;
    private final String authorization;
    private final String channel;
    private final String table;

    TwilioAssignmentChannel(JdbcTemplate jdbc, PlatformTransactionManager transactionManager,
            TicketAssignmentRepository assignments, ApplicationEventPublisher events,
            TaskExecutor deliveryExecutor, String accountSid, String authToken, String channel, String table) {
        if (!accountSid.matches("AC[0-9a-fA-F]{32}") || authToken.isBlank()) {
            throw new IllegalArgumentException("Configure the Twilio account SID and auth token.");
        }
        this.jdbc = jdbc;
        this.transactions = new TransactionTemplate(transactionManager);
        this.assignments = assignments;
        this.events = events;
        this.deliveryExecutor = deliveryExecutor;
        this.channel = channel;
        this.table = table;
        messagesUri = URI.create("https://api.twilio.com/2010-04-01/Accounts/" + accountSid + "/Messages.json");
        authorization = "Basic " + java.util.Base64.getEncoder()
                .encodeToString((accountSid + ":" + authToken).getBytes(StandardCharsets.UTF_8));
    }

    @Override
    public String getChannelName() {
        return channel;
    }

    @Override
    public boolean isEnabled() {
        return true;
    }

    @Override
    public void send(Notification notification) {
        User recipient = notification.getRecipient();
        if (!NotificationType.TICKET_ASSIGNED.name().equals(notification.getType())
                || notification.getTicket() == null || numberFor(recipient) == null) {
            return;
        }
        assignments.findByTicket_IdAndEndedAtIsNull(notification.getTicket().getId())
                .filter(assignment -> assignment.getWorker().getId().equals(recipient.getId())
                        && assignment.getAssignedBy().canDispatchMaintenance())
                .ifPresent(assignment -> {
                    jdbc.update("""
                        insert into %s (assignment_id, recipient_number, state, next_attempt_at)
                        values (?, ?, 'PENDING', ?)
                        """.formatted(table), assignment.getId(), numberFor(recipient), Timestamp.from(Instant.now()));
                    events.publishEvent(new AssignmentAlertQueued(channel, assignment.getId()));
                });
    }

    @TransactionalEventListener
    public void dispatchAfterCommit(AssignmentAlertQueued alert) {
        if (!channel.equals(alert.channel())) return;
        try {
            deliveryExecutor.execute(() -> transactions.executeWithoutResult(status -> deliver(alert.assignmentId())));
        } catch (TaskRejectedException ex) {
            log.debug("{} assignment alert {} will be picked up by the scheduled processor", channel, alert.assignmentId());
        }
    }

    @Scheduled(fixedDelay = 5000)
    public void processPending() {
        var ids = jdbc.queryForList("""
                select assignment_id from %s
                where state = 'PENDING' and next_attempt_at <= ? order by next_attempt_at limit 10
                """.formatted(table), Long.class, Timestamp.from(Instant.now()));
        for (Long id : ids) {
            transactions.executeWithoutResult(status -> deliver(id));
        }
    }

    private void deliver(Long id) {
        var alerts = jdbc.query("""
                select attempts, recipient_number from %s
                where assignment_id = ? and state = 'PENDING' and next_attempt_at <= ? for update
                """.formatted(table), (row, index) -> new Alert(row.getInt("attempts"), row.getString("recipient_number")),
                id, Timestamp.from(Instant.now()));
        if (alerts.isEmpty()) return;

        Alert alert = alerts.getFirst();
        var assignment = assignments.findById(id).orElse(null);
        if (assignment == null || assignment.getEndedAt() != null || TERMINAL.contains(assignment.getTicket().getStatus())
                || !alert.number().equals(numberFor(assignment.getWorker()))) {
            finish(id, "SKIPPED");
            return;
        }
        try {
            int status = sendMessage(messageForm(alert.number(), assignment.getTicket().getId()));
            if (status >= 200 && status < 300) {
                finish(id, "ACCEPTED");
            } else if (status == 429 || status >= 500) {
                retry(id, alert.attempts());
            } else {
                log.warn("{} rejected assignment alert {} with HTTP {}", channel, id, status);
                finish(id, "FAILED");
            }
        } catch (IOException ex) {
            retry(id, alert.attempts());
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            retry(id, alert.attempts());
        }
    }

    abstract String messageForm(String number, Long ticketId);

    abstract String optedInNumber(User worker);

    private int sendMessage(String form) throws IOException, InterruptedException {
        var request = HttpRequest.newBuilder(messagesUri).timeout(Duration.ofSeconds(10))
                .header("Authorization", authorization)
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form)).build();
        return client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
    }

    private void finish(Long id, String state) {
        jdbc.update("update %s set state = ? where assignment_id = ?".formatted(table), state, id);
    }

    private void retry(Long id, int attempts) {
        int nextAttempt = attempts + 1;
        if (nextAttempt >= MAX_ATTEMPTS) {
            log.warn("{} assignment alert {} exhausted retries", channel, id);
            finish(id, "FAILED");
            return;
        }
        jdbc.update("update %s set attempts = ?, next_attempt_at = ? where assignment_id = ?".formatted(table),
                nextAttempt, Timestamp.from(Instant.now().plusSeconds(30L << attempts)), id);
    }

    private String numberFor(User worker) {
        if (worker.getRole() != UserRole.MAINTENANCE_WORKER || worker.getStatus() != UserStatus.ACTIVE
                || worker.isMaintenanceCoordinator()) return null;
        String number = optedInNumber(worker);
        return isInternationalNumber(number) ? number : null;
    }

    static boolean isInternationalNumber(String number) {
        return number != null && number.matches("\\+[1-9][0-9]{7,14}");
    }

    static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    private record Alert(int attempts, String number) {}

    record AssignmentAlertQueued(String channel, Long assignmentId) {}
}
