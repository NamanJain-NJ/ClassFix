package in.ac.kiet.classfix.notification;

import in.ac.kiet.classfix.domain.Notification;
import in.ac.kiet.classfix.repository.NotificationRepository;
import org.springframework.stereotype.Component;

@Component
public class InAppNotificationChannel implements NotificationChannel {

    private final NotificationRepository notificationRepository;

    public InAppNotificationChannel(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    @Override
    public String getChannelName() {
        return "IN_APP";
    }

    @Override
    public boolean isEnabled() {
        return true;
    }

    @Override
    public void send(Notification notification) {
        if (notification != null && notification.getId() == null) {
            notificationRepository.save(notification);
        }
    }
}

