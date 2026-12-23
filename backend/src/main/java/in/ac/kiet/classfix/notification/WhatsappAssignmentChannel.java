package in.ac.kiet.classfix.notification;

import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.repository.TicketAssignmentRepository;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.task.TaskExecutor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;

@Component
@EnableScheduling
@ConditionalOnProperty(name = "classfix.notifications.whatsapp.enabled", havingValue = "true")
public class WhatsappAssignmentChannel extends TwilioAssignmentChannel {
    private final String sender;
    private final String contentSid;

    public WhatsappAssignmentChannel(
            JdbcTemplate jdbc, PlatformTransactionManager transactionManager, TicketAssignmentRepository assignments,
            ApplicationEventPublisher events, @Qualifier("applicationTaskExecutor") TaskExecutor deliveryExecutor,
            @Value("${classfix.notifications.whatsapp.account-sid}") String accountSid,
            @Value("${classfix.notifications.whatsapp.auth-token}") String authToken,
            @Value("${classfix.notifications.whatsapp.sender}") String sender,
            @Value("${classfix.notifications.whatsapp.content-sid}") String contentSid) {
        super(jdbc, transactionManager, assignments, events, deliveryExecutor, accountSid, authToken,
                "WHATSAPP", "whatsapp_assignment_alerts");
        if (!isInternationalNumber(sender) || !contentSid.matches("HX[0-9a-fA-F]{32}")) {
            throw new IllegalArgumentException("Configure the WhatsApp sender and content template.");
        }
        this.sender = sender;
        this.contentSid = contentSid;
    }

    @Override
    String optedInNumber(User worker) {
        return worker.isWhatsappOptIn() ? worker.getWhatsappNumber() : null;
    }

    @Override
    String messageForm(String number, Long ticketId) {
        String variables = "{\"1\":\"" + ticketId + "\",\"2\":\"" + ticketId + "\"}";
        return "To=" + encode("whatsapp:" + number) + "&From=" + encode("whatsapp:" + sender)
                + "&ContentSid=" + encode(contentSid) + "&ContentVariables=" + encode(variables);
    }
}
