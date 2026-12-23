package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.ClassroomQr;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClassroomQrRepository extends JpaRepository<ClassroomQr, Long> {

    Optional<ClassroomQr> findByToken(String token);

    Optional<ClassroomQr> findFirstByClassroom_IdAndRevokedAtIsNullOrderByCreatedAtDesc(Long classroomId);

    List<ClassroomQr> findByClassroom_IdAndRevokedAtIsNull(Long classroomId);

    boolean existsByClassroom_IdAndRevokedAtIsNull(Long classroomId);

    long countByClassroom_Id(Long classroomId);

    void deleteByClassroom_Id(Long classroomId);
}
