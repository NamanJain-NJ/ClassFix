package in.ac.kiet.classfix.web;

import in.ac.kiet.classfix.service.AdminAuditService;
import in.ac.kiet.classfix.web.dto.AuditLogPageResponse;
import in.ac.kiet.classfix.web.dto.AuditLogResponse;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/audit-logs")
public class AdminAuditController {

    private final AdminAuditService adminAuditService;

    public AdminAuditController(AdminAuditService adminAuditService) {
        this.adminAuditService = adminAuditService;
    }

    @GetMapping
    public List<AuditLogResponse> listLogs(
            @RequestParam(value = "action", required = false) String action,
            @RequestParam(value = "limit", defaultValue = "50") int limit) {
        return adminAuditService.listLogs(action, limit);
    }

    @GetMapping(params = {"page", "size"})
    public AuditLogPageResponse pageLogs(
            @RequestParam(value = "action", required = false) String action,
            @RequestParam("page") int page,
            @RequestParam("size") int size) {
        return adminAuditService.pageLogs(action, page, size);
    }
}

