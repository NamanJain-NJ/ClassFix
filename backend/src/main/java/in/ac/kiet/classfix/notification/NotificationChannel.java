package in.ac.kiet.classfix.notification;

import in.ac.kiet.classfix.domain.Notification;

public interface NotificationChannel {

    String getChannelName();

    boolean isEnabled();

    void send(Notification notification);
}

