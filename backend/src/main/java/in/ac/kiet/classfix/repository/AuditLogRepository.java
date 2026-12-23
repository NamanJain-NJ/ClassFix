package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.AuditLog;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {

    @Override
    @EntityGraph(attributePaths = "actor")
    Page<AuditLog> findAll(Pageable pageable);

    @EntityGraph(attributePaths = "actor")
    Page<AuditLog> findByAction(String action, Pageable pageable);

    List<AuditLog> findByEntityTypeAndEntityId(String entityType, String entityId);

    @Query("""
            select al from AuditLog al
            left join fetch al.actor
            order by al.createdAt desc
            """)
    List<AuditLog> findAllWithActor(Pageable pageable);

    @Query("""
            select al from AuditLog al
            left join fetch al.actor
            where al.action = :action
            order by al.createdAt desc
            """)
    List<AuditLog> findByActionWithActor(@Param("action") String action, Pageable pageable);
}

