package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.Notification;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    @Query("""
            select n from Notification n
            left join fetch n.ticket t
            left join fetch t.classroom
            where n.recipient.id = :recipientId
            order by n.createdAt desc
            """)
    List<Notification> findByRecipientIdWithTicket(@Param("recipientId") Long recipientId);

    @Query("""
            select n from Notification n
            left join fetch n.ticket t
            left join fetch t.classroom
            where n.recipient.id = :recipientId and n.readAt is null
            order by n.createdAt desc
            """)
    List<Notification> findUnreadByRecipientIdWithTicket(@Param("recipientId") Long recipientId);

    long countByRecipient_IdAndReadAtIsNull(Long recipientId);

    Optional<Notification> findByIdAndRecipient_Id(Long id, Long recipientId);

    @Modifying
    @Query("update Notification n set n.readAt = :now where n.recipient.id = :recipientId and n.readAt is null")
    int markAllAsRead(@Param("recipientId") Long recipientId, @Param("now") Instant now);
}
