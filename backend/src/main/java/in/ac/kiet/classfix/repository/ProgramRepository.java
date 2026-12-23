package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.Program;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProgramRepository extends JpaRepository<Program, Long> {

    Optional<Program> findByCode(String code);

    boolean existsByDepartment_IdAndCodeIgnoreCase(Long departmentId, String code);
}
