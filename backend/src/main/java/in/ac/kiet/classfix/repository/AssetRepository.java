package in.ac.kiet.classfix.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import in.ac.kiet.classfix.domain.Asset;
import in.ac.kiet.classfix.domain.AssetStatus;

public interface AssetRepository extends JpaRepository<Asset, Long> {

    List<Asset> findByClassroom_IdOrderByIdentifierAsc(Long classroomId);

    List<Asset> findByClassroom_IdAndStatusOrderByIdentifierAsc(Long classroomId, AssetStatus status);

    Optional<Asset> findByIdAndClassroom_Id(Long id, Long classroomId);

    @Query("""
            select a from Asset a
            join fetch a.classroom
            order by a.classroom.code asc, a.identifier asc
            """)
    List<Asset> findAllWithClassroom();
}

