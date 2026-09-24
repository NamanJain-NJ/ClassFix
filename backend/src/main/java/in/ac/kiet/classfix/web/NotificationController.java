package in.ac.kiet.classfix.web;

import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.service.NotificationService;
import in.ac.kiet.classfix.web.dto.NotificationResponse;
import in.ac.kiet.classfix.web.dto.UnreadCountResponse;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public List<NotificationResponse> list(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @RequestParam(name = "unreadOnly", defaultValue = "false") boolean unreadOnly) {
        return notificationService.listNotifications(principal, unreadOnly);
    }

    @GetMapping("/unread-count")
    public UnreadCountResponse getUnreadCount(
            @AuthenticationPrincipal ClassFixUserPrincipal principal) {
        return notificationService.getUnreadCount(principal);
    }

    @PatchMapping("/{id}/read")
    public NotificationResponse markAsRead(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long id) {
        return notificationService.markAsRead(principal, id);
    }

    @PostMapping("/mark-all-read")
    public Map<String, Object> markAllAsRead(
            @AuthenticationPrincipal ClassFixUserPrincipal principal) {
        int markedCount = notificationService.markAllAsRead(principal);
        return Map.of("markedCount", markedCount);
    }
}

