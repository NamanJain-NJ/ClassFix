package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.QuickFixRequest;
import in.ac.kiet.classfix.domain.QuickFixStatus;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface QuickFixRequestRepository extends JpaRepository<QuickFixRequest, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from QuickFixRequest r where r.id = :id")
    Optional<QuickFixRequest> findForUpdate(@Param("id") Long id);

    @Query("select r from QuickFixRequest r join fetch r.ticket t join fetch t.classroom join fetch r.requestedBy where r.ticket.id = :ticketId order by r.createdAt desc limit 1")
    Optional<QuickFixRequest> findTopByTicket_IdOrderByCreatedAtDesc(@Param("ticketId") Long ticketId);

    @Query("select r from QuickFixRequest r join fetch r.ticket t join fetch t.classroom join fetch r.requestedBy where r.status = :status order by r.requestedAt asc")
    List<QuickFixRequest> findByStatusOrderByRequestedAtAsc(@Param("status") QuickFixStatus status);

    @Query("select r from QuickFixRequest r join fetch r.ticket t join fetch t.classroom join fetch r.requestedBy order by r.requestedAt desc")
    List<QuickFixRequest> findAllByOrderByRequestedAtDesc();

    @Query("select r from QuickFixRequest r join fetch r.ticket t join fetch t.classroom join fetch r.requestedBy where r.requestedBy.id = :reporterId order by r.requestedAt desc")
    List<QuickFixRequest> findByRequestedBy_IdOrderByRequestedAtDesc(@Param("reporterId") Long reporterId);

    @Query("select r from QuickFixRequest r join fetch r.ticket t join fetch t.classroom join fetch r.requestedBy where r.assignedWorker.id = :workerId order by r.requestedAt desc")
    List<QuickFixRequest> findByAssignedWorker_IdOrderByRequestedAtDesc(@Param("workerId") Long workerId);

    boolean existsByTicket_IdAndStatusIn(Long ticketId, Collection<QuickFixStatus> statuses);
}

