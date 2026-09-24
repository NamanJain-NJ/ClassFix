package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.TicketEvent;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TicketEventRepository extends JpaRepository<TicketEvent, Long> {

    List<TicketEvent> findByTicket_IdOrderByCreatedAtAsc(Long ticketId);

    @Query(
            """
            select e from TicketEvent e
            join fetch e.ticket t
            join fetch t.classroom
            join fetch e.actor
            where t.reporter.id = :reporterId
            order by e.createdAt desc
            """)
    List<TicketEvent> findRecentForReporter(@Param("reporterId") Long reporterId);

    @Query(
            """
            select e from TicketEvent e
            join fetch e.actor
            where e.ticket.id = :ticketId
            order by e.createdAt asc
            """)
    List<TicketEvent> findWithActorByTicketId(@Param("ticketId") Long ticketId);
}
