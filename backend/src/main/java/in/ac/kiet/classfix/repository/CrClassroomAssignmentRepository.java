package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.CrClassroomAssignment;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CrClassroomAssignmentRepository extends JpaRepository<CrClassroomAssignment, Long> {

    @Query("select a.classroom.id from CrClassroomAssignment a where a.user.id = :userId")
    List<Long> findClassroomIdsByUserId(@Param("userId") Long userId);

    boolean existsByUser_IdAndClassroom_Id(Long userId, Long classroomId);

    List<CrClassroomAssignment> findByClassroom_Id(Long classroomId);

    @Query("select a from CrClassroomAssignment a join fetch a.user where a.classroom.id = :classroomId")
    List<CrClassroomAssignment> findWithUserByClassroomId(@Param("classroomId") Long classroomId);

    void deleteByUser_IdAndClassroom_Id(Long userId, Long classroomId);

    @Query("select a from CrClassroomAssignment a join fetch a.classroom where a.user.id = :userId")
    List<CrClassroomAssignment> findWithClassroomByUserId(@Param("userId") Long userId);
}

