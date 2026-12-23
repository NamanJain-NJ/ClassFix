package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.Section;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface SectionRepository extends JpaRepository<Section, Long> {

    Optional<Section> findByProgram_CodeAndYearLabelAndName(String programCode, String yearLabel, String name);

    boolean existsByProgram_IdAndYearLabelAndName(Long programId, String yearLabel, String name);

    @Query(
            """
            select s from Section s
            join fetch s.program p
            join fetch p.department
            order by p.code, s.yearLabel, s.name
            """)
    List<Section> findAllWithProgram();
}
