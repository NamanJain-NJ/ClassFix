package in.ac.kiet.classfix.audit;

import in.ac.kiet.classfix.domain.AuditLog;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.repository.AuditLogRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;

    public AuditService(AuditLogRepository auditLogRepository, UserRepository userRepository) {
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public void record(Long actorId, String action, String entityType, String entityId, String ipAddress) {
        AuditLog log = new AuditLog();
        if (actorId != null) {
            User actor = userRepository.findById(actorId).orElse(null);
            log.setActor(actor);
        }
        log.setAction(action);
        log.setEntityType(entityType);
        log.setEntityId(entityId);
        log.setIpAddress(trimToLength(ipAddress, 45));
        auditLogRepository.save(log);
    }

    private static String trimToLength(String value, int max) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() <= max ? trimmed : trimmed.substring(0, max);
    }
}
