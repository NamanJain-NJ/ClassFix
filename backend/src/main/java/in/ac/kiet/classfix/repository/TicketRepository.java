package in.ac.kiet.classfix.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import in.ac.kiet.classfix.domain.Ticket;

public interface TicketRepository extends JpaRepository<Ticket, Long> {

    @Query("""
            select count(t) > 0 from Ticket t left join t.asset a
            where t.classroom.id = :classroomId or a.classroom.id = :classroomId
            """)
    boolean existsForClassroomOrItsAssets(@Param("classroomId") Long classroomId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Ticket t where t.id = :id")
    java.util.Optional<Ticket> findForUpdate(@Param("id") Long id);

    @Query("""
            select t from Ticket t join fetch t.classroom
            where t.channel = in.ac.kiet.classfix.domain.TicketChannel.STANDARD and (
                t.status = in.ac.kiet.classfix.domain.TicketStatus.RESOLVED
                or (t.status in :incoming and not exists (
                    select 1 from TicketAssignment a where a.ticket = t and a.endedAt is null
                )) or exists (
                    select 1 from TicketAssignment a where a.ticket = t
                )
            )
            order by t.updatedAt desc, t.id desc
            """)
    List<Ticket> findForDispatch(@Param("incoming") java.util.Set<in.ac.kiet.classfix.domain.TicketStatus> incoming);

    @Query(
            """
            select t from Ticket t
            join fetch t.classroom
            where t.reporter.id = :reporterId
            order by t.createdAt desc
            """)
    List<Ticket> findByReporterIdWithClassroom(@Param("reporterId") Long reporterId);

    @Query(
            """
            select t from Ticket t
            join fetch t.classroom
            order by t.createdAt desc
            """)
    List<Ticket> findAllWithClassroom();

    @Query(
            """
            select t from Ticket t
            join fetch t.classroom
            where t.id = :id
            """)
    java.util.Optional<Ticket> findByIdWithClassroom(@Param("id") Long id);

    @Query("select t.status, count(t) from Ticket t where t.reporter.id = :reporterId group by t.status")
    List<Object[]> countByReporterIdGroupedByStatus(@Param("reporterId") Long reporterId);

    List<Ticket> findByReporter_IdAndClassroom_IdOrderByCreatedAtDesc(Long reporterId, Long classroomId);

    java.util.Optional<Ticket>
            findTopByReporter_IdAndClassroom_IdAndCategoryAndDescriptionAndCreatedAtAfterOrderByCreatedAtDesc(
                    Long reporterId,
                    Long classroomId,
                    String category,
                    String description,
                    java.time.Instant after);

    @Query("""
            select distinct t from Ticket t
            join fetch t.classroom
            join in.ac.kiet.classfix.domain.TicketAssignment ta on ta.ticket = t
            where ta.worker.id = :workerId and ta.endedAt is null
            and t.status in (
                in.ac.kiet.classfix.domain.TicketStatus.ASSIGNED,
                in.ac.kiet.classfix.domain.TicketStatus.IN_PROGRESS,
                in.ac.kiet.classfix.domain.TicketStatus.REOPENED,
                in.ac.kiet.classfix.domain.TicketStatus.REJECTED_RESOLUTION
            )
            order by t.createdAt desc
            """)
    List<Ticket> findActiveByWorkerId(@Param("workerId") Long workerId);

    @Query("""
            select distinct t from Ticket t
            join fetch t.classroom
            join in.ac.kiet.classfix.domain.TicketAssignment ta on ta.ticket = t
            where ta.worker.id = :workerId and ta.endedAt is null
            and t.status in (
                in.ac.kiet.classfix.domain.TicketStatus.AWAITING_PARTS,
                in.ac.kiet.classfix.domain.TicketStatus.ESCALATED
            )
            order by t.createdAt desc
            """)
    List<Ticket> findOnHoldByWorkerId(@Param("workerId") Long workerId);

    @Query("""
            select distinct t from Ticket t
            join fetch t.classroom
            join in.ac.kiet.classfix.domain.TicketAssignment ta on ta.ticket = t
            where ta.worker.id = :workerId and ta.endedAt is null
            and t.status not in (
                in.ac.kiet.classfix.domain.TicketStatus.VERIFIED,
                in.ac.kiet.classfix.domain.TicketStatus.CLOSED,
                in.ac.kiet.classfix.domain.TicketStatus.CANCELLED
            )
            order by t.createdAt desc
            """)
    List<Ticket> findAllActiveAssignedByWorkerId(@Param("workerId") Long workerId);

    @Query("""
            select distinct t from Ticket t
            join fetch t.classroom
            left join in.ac.kiet.classfix.domain.TicketAssignment ta on ta.ticket = t and ta.worker.id = :workerId and ta.endedAt is null
            where t.channel = in.ac.kiet.classfix.domain.TicketChannel.QUICKFIX
            and t.status not in (
                in.ac.kiet.classfix.domain.TicketStatus.VERIFIED,
                in.ac.kiet.classfix.domain.TicketStatus.CLOSED,
                in.ac.kiet.classfix.domain.TicketStatus.CANCELLED
            )
            and (
                ta.id is not null
                or (
                    t.status = in.ac.kiet.classfix.domain.TicketStatus.SUBMITTED
                    and not exists (select 1 from in.ac.kiet.classfix.domain.TicketAssignment ta2 where ta2.ticket = t and ta2.endedAt is null)
                )
            )
            order by t.createdAt desc
            """)
    List<Ticket> findQuickFixForWorker(@Param("workerId") Long workerId);

    @Query("""
            select t from Ticket t
            join fetch t.classroom
            where (
                t.status = in.ac.kiet.classfix.domain.TicketStatus.APPROVED
                or (t.status = in.ac.kiet.classfix.domain.TicketStatus.SUBMITTED and t.channel = in.ac.kiet.classfix.domain.TicketChannel.QUICKFIX)
            )
            and not exists (select 1 from in.ac.kiet.classfix.domain.TicketAssignment ta where ta.ticket = t and ta.endedAt is null)
            order by t.createdAt asc
            """)
    List<Ticket> findClaimableTickets();

    @Query("""
            select distinct t from Ticket t
            join fetch t.classroom
            join in.ac.kiet.classfix.domain.TicketAssignment ta on ta.ticket = t
            where ta.worker.id = :workerId
            and (
                ta.endedAt is not null
                or t.status in (
                    in.ac.kiet.classfix.domain.TicketStatus.RESOLVED,
                    in.ac.kiet.classfix.domain.TicketStatus.VERIFICATION_PENDING,
                    in.ac.kiet.classfix.domain.TicketStatus.VERIFIED,
                    in.ac.kiet.classfix.domain.TicketStatus.CLOSED
                )
            )
            order by t.updatedAt desc
            """)
    List<Ticket> findHistoryByWorkerId(@Param("workerId") Long workerId);
}

