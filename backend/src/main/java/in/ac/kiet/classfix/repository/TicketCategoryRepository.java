package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.TicketCategory;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TicketCategoryRepository extends JpaRepository<TicketCategory, Long> {

    List<TicketCategory> findByActiveTrueOrderByDisplayOrderAsc();

    Optional<TicketCategory> findByCodeAndActiveTrue(String code);

    Optional<TicketCategory> findByCode(String code);
}

