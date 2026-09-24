package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.TicketAssignment;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TicketAssignmentRepository extends JpaRepository<TicketAssignment, Long> {

    Optional<TicketAssignment> findByTicket_IdAndEndedAtIsNull(Long ticketId);

    boolean existsByTicket_IdAndWorker_IdAndEndedAtIsNull(Long ticketId, Long workerId);

    boolean existsByTicket_IdAndWorker_Id(Long ticketId, Long workerId);

    java.util.List<TicketAssignment> findByTicket_IdOrderByAssignedAtDesc(Long ticketId);
}

