package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.QuickFixEvent;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface QuickFixEventRepository extends JpaRepository<QuickFixEvent, Long> {

    @Query("select e from QuickFixEvent e join fetch e.actor where e.request.id = :requestId order by e.createdAt asc")
    List<QuickFixEvent> findByRequest_IdOrderByCreatedAtAsc(@Param("requestId") Long requestId);
}

