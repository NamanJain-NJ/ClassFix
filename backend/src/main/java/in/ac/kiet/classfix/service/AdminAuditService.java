package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.domain.AuditLog;
import in.ac.kiet.classfix.repository.AuditLogRepository;
import in.ac.kiet.classfix.web.dto.AuditLogPageResponse;
import in.ac.kiet.classfix.web.dto.AuditLogResponse;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("hasRole('ADMIN')")
public class AdminAuditService {

    private final AuditLogRepository auditLogRepository;

    public AdminAuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional(readOnly = true)
    public List<AuditLogResponse> listLogs(String action, int limit) {
        int boundedLimit = Math.max(1, Math.min(limit, 100));
        List<AuditLog> logs = (action != null && !action.isBlank())
                ? auditLogRepository.findByActionWithActor(action.trim(), PageRequest.of(0, boundedLimit))
                : auditLogRepository.findAllWithActor(PageRequest.of(0, boundedLimit));

        return logs.stream().map(AdminOverviewService::toAuditResponse).toList();
    }

    @Transactional(readOnly = true)
    public AuditLogPageResponse pageLogs(String action, int page, int size) {
        var request = PageRequest.of(Math.max(0, page), Math.max(1, Math.min(size, 100)),
                Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        var logs = action != null && !action.isBlank()
                ? auditLogRepository.findByAction(action.trim(), request)
                : auditLogRepository.findAll(request);
        return new AuditLogPageResponse(logs.map(AdminOverviewService::toAuditResponse).getContent(),
                logs.getTotalElements(), logs.getTotalPages(), logs.getNumber(), logs.getSize());
    }
}

