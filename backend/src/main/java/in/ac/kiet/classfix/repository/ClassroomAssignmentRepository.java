package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.ClassroomAssignment;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClassroomAssignmentRepository extends JpaRepository<ClassroomAssignment, Long> {

    @Query(
            """
            select a from ClassroomAssignment a
            join fetch a.section s
            join fetch a.classroom
            join fetch s.program
            where s.program.code = :programCode
              and s.yearLabel = :yearLabel
              and a.effectiveTo is null
            """)
    List<ClassroomAssignment> findCurrentByProgramAndYear(
            @Param("programCode") String programCode, @Param("yearLabel") String yearLabel);

    @Query(
            """
            select a from ClassroomAssignment a
            join fetch a.section s
            join fetch s.program
            where a.classroom.id = :classroomId
            order by a.effectiveFrom desc
            """)
    List<ClassroomAssignment> findByClassroom_IdOrderByEffectiveFromDesc(@Param("classroomId") Long classroomId);

    List<ClassroomAssignment> findBySection_IdAndEffectiveToIsNull(Long sectionId);

    List<ClassroomAssignment> findByClassroom_IdAndEffectiveToIsNull(Long classroomId);

    @Query(
            """
            select a from ClassroomAssignment a
            join fetch a.section s
            join fetch s.program p
            join fetch p.department
            join fetch a.classroom
            where a.classroom.id in :classroomIds
              and a.effectiveTo is null
            """)
    List<ClassroomAssignment> findCurrentByClassroomIds(@Param("classroomIds") List<Long> classroomIds);
}
