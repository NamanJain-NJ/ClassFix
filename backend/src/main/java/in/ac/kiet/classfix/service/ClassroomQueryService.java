package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.ClassroomAssignment;
import in.ac.kiet.classfix.domain.ClassroomQr;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.repository.ClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.ClassroomQrRepository;
import in.ac.kiet.classfix.repository.ClassroomRepository;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.web.dto.ClassroomSummaryResponse;
import in.ac.kiet.classfix.web.dto.QrClassroomResponse;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ClassroomQueryService {

    private final ClassroomRepository classroomRepository;
    private final ClassroomQrRepository classroomQrRepository;
    private final CrClassroomAssignmentRepository crClassroomAssignmentRepository;
    private final ClassroomAssignmentRepository classroomAssignmentRepository;
    private final ClassroomAuthorizationService classroomAuthorizationService;
    private final in.ac.kiet.classfix.repository.AssetRepository assetRepository;

    public ClassroomQueryService(
            ClassroomRepository classroomRepository,
            ClassroomQrRepository classroomQrRepository,
            CrClassroomAssignmentRepository crClassroomAssignmentRepository,
            ClassroomAssignmentRepository classroomAssignmentRepository,
            ClassroomAuthorizationService classroomAuthorizationService,
            in.ac.kiet.classfix.repository.AssetRepository assetRepository) {
        this.classroomRepository = classroomRepository;
        this.classroomQrRepository = classroomQrRepository;
        this.crClassroomAssignmentRepository = crClassroomAssignmentRepository;
        this.classroomAssignmentRepository = classroomAssignmentRepository;
        this.classroomAuthorizationService = classroomAuthorizationService;
        this.assetRepository = assetRepository;
    }

    @Transactional(readOnly = true)
    public List<ClassroomSummaryResponse> listVisible(ClassFixUserPrincipal principal) {
        if (principal.getRole() == UserRole.ADMIN) {
            return withCurrentSection(classroomRepository.findAll());
        }
        if (principal.getRole() != UserRole.CR) {
            return List.of();
        }
        List<Classroom> rooms = crClassroomAssignmentRepository.findClassroomIdsByUserId(principal.getId()).stream()
                .map(classroomAuthorizationService::requireClassroom)
                .toList();
        return withCurrentSection(rooms);
    }

    @Transactional(readOnly = true)
    public ClassroomSummaryResponse getVisible(ClassFixUserPrincipal principal, Long classroomId) {
        Classroom classroom = classroomAuthorizationService.requireClassroom(classroomId);
        if (principal.getRole() == UserRole.ADMIN) {
            return withCurrentSection(List.of(classroom)).getFirst();
        }
        if (principal.getRole() != UserRole.CR) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
        classroomAuthorizationService.requireAssignedCr(principal.getId(), classroom);
        return withCurrentSection(List.of(classroom)).getFirst();
    }

    @Transactional(readOnly = true)
    public List<in.ac.kiet.classfix.web.dto.AssetResponse> listAssets(
            ClassFixUserPrincipal principal, Long classroomId) {
        Classroom classroom = classroomAuthorizationService.requireClassroom(classroomId);
        if (principal.getRole() == UserRole.ADMIN) {
            return assetRepository
                    .findByClassroom_IdAndStatusOrderByIdentifierAsc(classroom.getId(), in.ac.kiet.classfix.domain.AssetStatus.ACTIVE)
                    .stream()
                    .map(a -> new in.ac.kiet.classfix.web.dto.AssetResponse(
                            String.valueOf(a.getId()), a.getAssetType(), a.getIdentifier(), a.getStatus().name()))
                    .toList();
        }
        if (principal.getRole() != UserRole.CR) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
        classroomAuthorizationService.requireAssignedCr(principal.getId(), classroom);
        return assetRepository
                .findByClassroom_IdAndStatusOrderByIdentifierAsc(classroom.getId(), in.ac.kiet.classfix.domain.AssetStatus.ACTIVE)
                .stream()
                .map(a -> new in.ac.kiet.classfix.web.dto.AssetResponse(
                        String.valueOf(a.getId()), a.getAssetType(), a.getIdentifier(), a.getStatus().name()))
                .toList();
    }

    @PreAuthorize("hasRole('CR')")
    @Transactional(readOnly = true)
    public QrClassroomResponse resolveQr(ClassFixUserPrincipal principal, String token) {
        if (token == null || token.isBlank() || token.length() > 64) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "qr_not_found");
        }
        ClassroomQr qr = classroomQrRepository
                .findByToken(token)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "qr_not_found"));
        if (qr.getRevokedAt() != null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "qr_revoked");
        }
        Classroom classroom = qr.getClassroom();
        classroomAuthorizationService.requireActiveAssignedCr(principal.getId(), classroom);
        return ClassroomMapper.toQrClassroom(classroom);
    }

    List<ClassroomSummaryResponse> withCurrentSection(List<Classroom> classrooms) {
        if (classrooms.isEmpty()) {
            return List.of();
        }
        List<Long> ids = classrooms.stream().map(Classroom::getId).toList();
        Map<Long, ClassroomAssignment> current = classroomAssignmentRepository.findCurrentByClassroomIds(ids).stream()
                .collect(Collectors.toMap(row -> row.getClassroom().getId(), row -> row, (left, right) -> left));
        return classrooms.stream()
                .map(classroom -> ClassroomMapper.toSummary(classroom, current.get(classroom.getId())))
                .toList();
    }
}
