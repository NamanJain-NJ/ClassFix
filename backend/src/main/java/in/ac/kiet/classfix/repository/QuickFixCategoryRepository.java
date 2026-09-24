package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.QuickFixCategory;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface QuickFixCategoryRepository extends JpaRepository<QuickFixCategory, Long> {

    Optional<QuickFixCategory> findByCodeAndActiveTrue(String code);

    List<QuickFixCategory> findByActiveTrueOrderByLabelAsc();
}
