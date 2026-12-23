package in.ac.kiet.classfix.notification;

import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.repository.TicketAssignmentRepository;
import java.net.URI;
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
@ConditionalOnProperty(name = "classfix.notifications.sms.enabled", havingValue = "true")
public class SmsAssignmentChannel extends TwilioAssignmentChannel {
    private final String messagingServiceSid;
    private final String portalUrl;

    public SmsAssignmentChannel(
            JdbcTemplate jdbc, PlatformTransactionManager transactionManager, TicketAssignmentRepository assignments,
            ApplicationEventPublisher events, @Qualifier("applicationTaskExecutor") TaskExecutor deliveryExecutor,
            @Value("${classfix.notifications.sms.account-sid}") String accountSid,
            @Value("${classfix.notifications.sms.auth-token}") String authToken,
            @Value("${classfix.notifications.sms.messaging-service-sid}") String messagingServiceSid,
            @Value("${classfix.notifications.sms.portal-url}") String portalUrl) {
        super(jdbc, transactionManager, assignments, events, deliveryExecutor, accountSid, authToken,
                "SMS", "sms_assignment_alerts");
        var portal = URI.create(portalUrl);
        if (!messagingServiceSid.matches("MG[0-9a-fA-F]{32}") || !"https".equalsIgnoreCase(portal.getScheme())
                || portal.getHost() == null || portal.getRawQuery() != null || portal.getFragment() != null
                || portal.getUserInfo() != null) {
            throw new IllegalArgumentException("Configure the Twilio SMS Messaging Service SID and HTTPS portal URL.");
        }
        this.messagingServiceSid = messagingServiceSid;
        this.portalUrl = portalUrl.replaceAll("/+$", "");
    }

    @Override
    String optedInNumber(User worker) {
        return worker.getSmsNumber();
    }

    @Override
    String messageForm(String number, Long ticketId) {
        String taskUrl = portalUrl + "/access?next=" + encode("/app/tickets/" + ticketId);
        String body = "ClassFix: The Maintenance Coordinator assigned you ticket #" + ticketId + ". Open task: " + taskUrl;
        return "To=" + encode(number) + "&MessagingServiceSid=" + encode(messagingServiceSid) + "&Body=" + encode(body);
    }
}
