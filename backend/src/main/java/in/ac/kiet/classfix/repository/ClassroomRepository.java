package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.Classroom;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClassroomRepository extends JpaRepository<Classroom, Long> {

    Optional<Classroom> findByCode(String code);

    boolean existsByCode(String code);
}
