package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.Attachment;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AttachmentRepository extends JpaRepository<Attachment, Long> {

    List<Attachment> findByTicket_IdOrderByCreatedAtAsc(Long ticketId);
}
