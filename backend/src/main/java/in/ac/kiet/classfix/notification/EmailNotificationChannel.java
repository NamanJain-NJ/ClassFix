package in.ac.kiet.classfix.notification;

import in.ac.kiet.classfix.domain.Notification;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class EmailNotificationChannel implements NotificationChannel {

    private static final Logger log = LoggerFactory.getLogger(EmailNotificationChannel.class);

    private final boolean enabled;

    public EmailNotificationChannel(
            @Value("${classfix.notifications.email.enabled:false}") boolean enabled) {
        this.enabled = enabled;
    }

    @Override
    public String getChannelName() {
        return "EMAIL";
    }

    @Override
    public boolean isEnabled() {
        return enabled;
    }

    @Override
    public void send(Notification notification) {
        if (!isEnabled()) {
            log.debug("Email notifications disabled. Skipping email delivery for notification id={}", notification.getId());
            return;
        }
        // In the future when SMTP/SES credentials are provided, outbound delivery will be performed here.
        log.info("Sending external email notification to recipient={}", notification.getRecipient().getEmail());
    }
}

