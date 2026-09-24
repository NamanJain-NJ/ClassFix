package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.repository.ClassroomRepository;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ClassroomAuthorizationService {

    private final ClassroomRepository classroomRepository;
    private final CrClassroomAssignmentRepository crClassroomAssignmentRepository;

    public ClassroomAuthorizationService(
            ClassroomRepository classroomRepository, CrClassroomAssignmentRepository crClassroomAssignmentRepository) {
        this.classroomRepository = classroomRepository;
        this.crClassroomAssignmentRepository = crClassroomAssignmentRepository;
    }

    public Classroom requireClassroom(Long classroomId) {
        return classroomRepository
                .findById(classroomId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "classroom_not_found"));
    }

    public void requireAssignedCr(Long userId, Classroom classroom) {
        if (!crClassroomAssignmentRepository.existsByUser_IdAndClassroom_Id(userId, classroom.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
    }

    public void requireActiveAssignedCr(Long userId, Classroom classroom) {
        requireAssignedCr(userId, classroom);
        if (!classroom.isActive()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "classroom_inactive");
        }
    }

    public boolean isAssignedActiveCr(Long userId, Classroom classroom) {
        if (classroom == null || !classroom.isActive()) {
            return false;
        }
        return crClassroomAssignmentRepository.existsByUser_IdAndClassroom_Id(userId, classroom.getId());
    }
}
