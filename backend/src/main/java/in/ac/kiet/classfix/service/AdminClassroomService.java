package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.audit.AuditActions;
import in.ac.kiet.classfix.audit.AuditService;
import in.ac.kiet.classfix.domain.Asset;
import in.ac.kiet.classfix.domain.AssetStatus;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.ClassroomAssignment;
import in.ac.kiet.classfix.domain.ClassroomQr;
import in.ac.kiet.classfix.domain.CrClassroomAssignment;
import in.ac.kiet.classfix.domain.Section;
import in.ac.kiet.classfix.domain.Program;
import in.ac.kiet.classfix.repository.DepartmentRepository;
import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.web.dto.DepartmentSummaryResponse;
import org.springframework.data.domain.Sort;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.AssetRepository;
import in.ac.kiet.classfix.repository.ClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.ClassroomQrRepository;
import in.ac.kiet.classfix.repository.ClassroomRepository;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.SectionRepository;
import in.ac.kiet.classfix.repository.ProgramRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.web.dto.AssignCrRequest;
import in.ac.kiet.classfix.web.dto.AssignSectionRequest;
import in.ac.kiet.classfix.web.dto.ClassroomAssetResponse;
import in.ac.kiet.classfix.web.dto.ClassroomDetailResponse;
import in.ac.kiet.classfix.web.dto.ClassroomQrResponse;
import in.ac.kiet.classfix.web.dto.CreateAssetRequest;
import in.ac.kiet.classfix.web.dto.CrAssignmentResponse;
import in.ac.kiet.classfix.web.dto.CreateClassroomRequest;
import in.ac.kiet.classfix.web.dto.SectionSummaryResponse;
import in.ac.kiet.classfix.web.dto.ProgramSummaryResponse;
import in.ac.kiet.classfix.web.dto.UpdateAssetRequest;
import in.ac.kiet.classfix.web.dto.UpdateClassroomRequest;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AdminClassroomService {

    private final ClassroomRepository classroomRepository;
    private final ClassroomQrRepository classroomQrRepository;
    private final ClassroomAssignmentRepository classroomAssignmentRepository;
    private final CrClassroomAssignmentRepository crClassroomAssignmentRepository;
    private final AssetRepository assetRepository;
    private final TicketRepository ticketRepository;
    private final SectionRepository sectionRepository;
    private final ProgramRepository programRepository;
    private final DepartmentRepository departmentRepository;
    private final AdminUserService adminUserService;
    private final UserRepository userRepository;
    private final ClassroomQrIssuer classroomQrIssuer;
    private final AuditService auditService;

    public AdminClassroomService(
            ClassroomRepository classroomRepository,
            ClassroomQrRepository classroomQrRepository,
            ClassroomAssignmentRepository classroomAssignmentRepository,
            CrClassroomAssignmentRepository crClassroomAssignmentRepository,
            AssetRepository assetRepository,
            TicketRepository ticketRepository,
            SectionRepository sectionRepository,
            ProgramRepository programRepository,
            DepartmentRepository departmentRepository,
            AdminUserService adminUserService,
            UserRepository userRepository,
            ClassroomQrIssuer classroomQrIssuer,
            AuditService auditService) {
        this.classroomRepository = classroomRepository;
        this.classroomQrRepository = classroomQrRepository;
        this.classroomAssignmentRepository = classroomAssignmentRepository;
        this.crClassroomAssignmentRepository = crClassroomAssignmentRepository;
        this.assetRepository = assetRepository;
        this.ticketRepository = ticketRepository;
        this.sectionRepository = sectionRepository;
        this.programRepository = programRepository;
        this.departmentRepository = departmentRepository;
        this.adminUserService = adminUserService;
        this.userRepository = userRepository;
        this.classroomQrIssuer = classroomQrIssuer;
        this.auditService = auditService;
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional(readOnly = true)
    public List<CrAssignmentResponse> listAssignableCrs() {
        return userRepository.findByRoleAndStatus(UserRole.CR, UserStatus.ACTIVE).stream()
                .map(user -> new CrAssignmentResponse(String.valueOf(user.getId()), user.getDisplayName(), user.getEmail()))
                .toList();
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional(readOnly = true)
    public List<ClassroomDetailResponse> list() {
        return classroomRepository.findAll().stream().map(this::toDetail).toList();
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional(readOnly = true)
    public ClassroomDetailResponse get(Long classroomId) {
        return toDetail(requireClassroom(classroomId));
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional(readOnly = true)
    public List<SectionSummaryResponse> listSections() {
        return sectionRepository.findAllWithProgram().stream().map(ClassroomMapper::toSection).toList();
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional(readOnly = true)
    public List<ProgramSummaryResponse> listPrograms() {
        return programRepository.findAll(Sort.by("code", "id")).stream()
                .map(program -> new ProgramSummaryResponse(program.getId().toString(), program.getCode(), program.getName()))
                .toList();
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional(readOnly = true)
    public List<DepartmentSummaryResponse> listDepartments() {
        return departmentRepository.findAll(Sort.by("code")).stream()
                .map(department -> new DepartmentSummaryResponse(
                        department.getId().toString(), department.getCode(), department.getName()))
                .toList();
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional
    public ClassroomDetailResponse create(CreateClassroomRequest request, ClassFixUserPrincipal principal, String ip) {
        Long actorId = principal.getId();
        if (request.newCr() != null && request.newCrs() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "choose_one_cr_input");
        }
        if (request.sectionId() != null && request.newSection() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "choose_one_section");
        }
        String code = request.code().trim();
        if (classroomRepository.existsByCode(code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "classroom_code_taken");
        }
        Classroom classroom = new Classroom();
        classroom.setCode(code);
        classroom.setLabel(request.label().trim());
        classroom.setBuilding(blankToNull(request.building()));
        classroom.setFloor(blankToNull(request.floor()));
        classroom.setActive(request.active() == null || request.active());
        classroomRepository.save(classroom);
        issueQr(classroom);
        auditService.record(actorId, AuditActions.CLASSROOM_CREATED, "classroom", String.valueOf(classroom.getId()), ip);
        auditService.record(actorId, AuditActions.QR_ISSUED, "classroom", String.valueOf(classroom.getId()), ip);
        Long sectionId = request.newSection() == null ? request.sectionId() : createSection(request.newSection(), principal, ip).getId();
        if (sectionId != null) {
            assignSection(classroom.getId(), new AssignSectionRequest(sectionId, null), actorId, ip);
        }
        List<CreateClassroomRequest.NewCr> representatives = request.newCrs() != null ? request.newCrs()
                : request.newCr() == null ? List.of() : List.of(request.newCr());
        for (CreateClassroomRequest.NewCr representative : representatives) {
            User cr = adminUserService.createClassRepresentative(representative, actorId, ip);
            assignCr(classroom.getId(), new AssignCrRequest(cr.getId()), actorId, ip);
        }
        return toDetail(classroom);
    }

    private Section createSection(
            CreateClassroomRequest.NewSection request, ClassFixUserPrincipal principal, String ip) {
        if ((request.programId() == null) == (request.newProgram() == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "choose_one_program");
        }
        Program program = request.newProgram() == null
                ? programRepository.findById(request.programId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "program_not_found"))
                : createProgram(request.newProgram(), principal, ip);
        String yearLabel = request.yearLabel().trim();
        String name = request.name().trim();
        if (sectionRepository.existsByProgram_IdAndYearLabelAndName(program.getId(), yearLabel, name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "section_already_exists");
        }
        Section section = new Section();
        section.setProgram(program);
        section.setYearLabel(yearLabel);
        section.setName(name);
        return sectionRepository.save(section);
    }

    private Program createProgram(CreateClassroomRequest.NewProgram request, ClassFixUserPrincipal principal, String ip) {
        var department = departmentRepository.findById(request.departmentId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "department_not_found"));
        String code = request.code().trim().toUpperCase(java.util.Locale.ROOT);
        if (programRepository.existsByDepartment_IdAndCodeIgnoreCase(department.getId(), code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "program_code_taken");
        }
        Program program = new Program();
        program.setDepartment(department);
        program.setCode(code);
        program.setName(request.name().trim());
        programRepository.save(program);
        auditService.record(principal.getId(), AuditActions.PROGRAM_CREATED, "program", program.getId().toString(), ip);
        return program;
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void delete(Long classroomId, Long actorId, String ip) {
        Classroom classroom = requireClassroom(classroomId);
        if (ticketRepository.existsForClassroomOrItsAssets(classroomId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "classroom_has_tickets");
        }
        classroomQrRepository.deleteByClassroom_Id(classroomId);
        classroomAssignmentRepository.deleteAll(classroomAssignmentRepository.findByClassroom_IdOrderByEffectiveFromDesc(classroomId));
        crClassroomAssignmentRepository.deleteAll(crClassroomAssignmentRepository.findByClassroom_Id(classroomId));
        assetRepository.deleteAll(assetRepository.findByClassroom_IdOrderByIdentifierAsc(classroomId));
        classroomRepository.delete(classroom);
        auditService.record(actorId, AuditActions.CLASSROOM_DELETED, "classroom", classroomId.toString(), ip);
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional
    public ClassroomDetailResponse update(Long classroomId, UpdateClassroomRequest request, Long actorId, String ip) {
        Classroom classroom = requireClassroom(classroomId);
        if (request.label() != null && !request.label().isBlank()) {
            classroom.setLabel(request.label().trim());
        }
        if (request.building() != null) {
            classroom.setBuilding(blankToNull(request.building()));
        }
        if (request.floor() != null) {
            classroom.setFloor(blankToNull(request.floor()));
        }
        if (request.active() != null) {
            classroom.setActive(request.active());
        }
        auditService.record(actorId, AuditActions.CLASSROOM_UPDATED, "classroom", String.valueOf(classroom.getId()), ip);
        return toDetail(classroom);
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional
    public ClassroomQrResponse rotateQr(Long classroomId, Long actorId, String ip) {
        Classroom classroom = requireClassroom(classroomId);
        revokeActive(classroom);
        ClassroomQr qr = issueQr(classroom);
        auditService.record(actorId, AuditActions.QR_ROTATED, "classroom", String.valueOf(classroom.getId()), ip);
        return ClassroomMapper.toQr(qr, classroomQrIssuer.scanUrl(qr.getToken()));
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional
    public void revokeQr(Long classroomId, Long actorId, String ip) {
        Classroom classroom = requireClassroom(classroomId);
        revokeActive(classroom);
        auditService.record(actorId, AuditActions.QR_REVOKED, "classroom", String.valueOf(classroom.getId()), ip);
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional
    public ClassroomDetailResponse assignSection(
            Long classroomId, AssignSectionRequest request, Long actorId, String ip) {
        Classroom classroom = requireClassroom(classroomId);
        Section section = sectionRepository
                .findById(request.sectionId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "section_not_found"));
        LocalDate from = request.effectiveFrom() == null ? LocalDate.now() : request.effectiveFrom();
        closeCurrent(classroomAssignmentRepository.findBySection_IdAndEffectiveToIsNull(section.getId()), from);
        closeCurrent(classroomAssignmentRepository.findByClassroom_IdAndEffectiveToIsNull(classroom.getId()), from);
        ClassroomAssignment assignment = new ClassroomAssignment();
        assignment.setClassroom(classroom);
        assignment.setSection(section);
        assignment.setEffectiveFrom(from);
        classroomAssignmentRepository.save(assignment);
        auditService.record(actorId, AuditActions.SECTION_ASSIGNED, "classroom", String.valueOf(classroom.getId()), ip);
        return toDetail(classroom);
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional
    public ClassroomDetailResponse assignCr(Long classroomId, AssignCrRequest request, Long actorId, String ip) {
        Classroom classroom = requireClassroom(classroomId);
        User user = userRepository
                .findById(request.userId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "user_not_found"));
        if (user.getRole() != UserRole.CR || user.getStatus() != UserStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_cr");
        }
        if (!crClassroomAssignmentRepository.existsByUser_IdAndClassroom_Id(user.getId(), classroom.getId())) {
            CrClassroomAssignment assignment = new CrClassroomAssignment();
            assignment.setUser(user);
            assignment.setClassroom(classroom);
            crClassroomAssignmentRepository.save(assignment);
        }
        auditService.record(actorId, AuditActions.CR_ASSIGNED, "classroom", String.valueOf(classroom.getId()), ip);
        return toDetail(classroom);
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional
    public ClassroomDetailResponse unassignCr(Long classroomId, Long userId, Long actorId, String ip) {
        Classroom classroom = requireClassroom(classroomId);
        crClassroomAssignmentRepository.deleteByUser_IdAndClassroom_Id(userId, classroom.getId());
        auditService.record(actorId, AuditActions.CR_UNASSIGNED, "classroom", String.valueOf(classroom.getId()), ip);
        return toDetail(classroom);
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional
    public ClassroomDetailResponse addAsset(Long classroomId, CreateAssetRequest request, Long actorId, String ip) {
        Classroom classroom = requireClassroom(classroomId);
        Asset asset = new Asset();
        asset.setClassroom(classroom);
        asset.setAssetType(request.assetType().trim());
        asset.setIdentifier(request.identifier().trim());
        asset.setStatus(AssetStatus.ACTIVE);
        assetRepository.save(asset);
        auditService.record(actorId, AuditActions.ASSET_CREATED, "asset", String.valueOf(asset.getId()), ip);
        return toDetail(classroom);
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional
    public Asset updateAsset(Long assetId, UpdateAssetRequest request, Long actorId, String ip) {
        Asset asset = assetRepository
                .findById(assetId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "asset_not_found"));
        if (request.assetType() != null && !request.assetType().isBlank()) {
            asset.setAssetType(request.assetType().trim());
        }
        if (request.identifier() != null && !request.identifier().isBlank()) {
            asset.setIdentifier(request.identifier().trim());
        }
        if (request.status() != null) {
            asset.setStatus(request.status());
        }
        auditService.record(actorId, AuditActions.ASSET_UPDATED, "asset", String.valueOf(asset.getId()), ip);
        return asset;
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'MAINTENANCE_COORDINATOR')")
    @Transactional(readOnly = true)
    public List<ClassroomAssetResponse> listAssets() {
        return assetRepository.findAllWithClassroom().stream()
                .map(ClassroomAssetResponse::fromAsset)
                .toList();
    }


    @Transactional
    public void ensureQrForAllClassrooms() {
        for (Classroom classroom : classroomRepository.findAll()) {
            if (classroomQrRepository.countByClassroom_Id(classroom.getId()) == 0) {
                issueQr(classroom);
                auditService.record(null, AuditActions.QR_ISSUED, "classroom", String.valueOf(classroom.getId()), null);
            }
        }
    }

    private ClassroomQr issueQr(Classroom classroom) {
        ClassroomQr qr = new ClassroomQr();
        qr.setClassroom(classroom);
        qr.setToken(classroomQrIssuer.newToken());
        return classroomQrRepository.save(qr);
    }

    private void revokeActive(Classroom classroom) {
        Instant now = Instant.now();
        for (ClassroomQr qr : classroomQrRepository.findByClassroom_IdAndRevokedAtIsNull(classroom.getId())) {
            qr.setRevokedAt(now);
        }
    }

    private void closeCurrent(List<ClassroomAssignment> current, LocalDate from) {
        LocalDate end = from.minusDays(1);
        for (ClassroomAssignment assignment : current) {
            assignment.setEffectiveTo(end.isBefore(assignment.getEffectiveFrom()) ? assignment.getEffectiveFrom() : end);
        }
    }

    private Classroom requireClassroom(Long classroomId) {
        return classroomRepository
                .findById(classroomId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "classroom_not_found"));
    }

    private ClassroomDetailResponse toDetail(Classroom classroom) {
        ClassroomQr qr = classroomQrRepository
                .findFirstByClassroom_IdAndRevokedAtIsNullOrderByCreatedAtDesc(classroom.getId())
                .orElse(null);
        ClassroomQrResponse qrResponse =
                qr == null ? null : ClassroomMapper.toQr(qr, classroomQrIssuer.scanUrl(qr.getToken()));
        var sections = classroomAssignmentRepository.findByClassroom_IdOrderByEffectiveFromDesc(classroom.getId()).stream()
                .map(ClassroomMapper::toSectionAssignment)
                .toList();
        var crs = crClassroomAssignmentRepository.findWithUserByClassroomId(classroom.getId()).stream()
                .map(ClassroomMapper::toCr)
                .toList();
        var assets = assetRepository.findByClassroom_IdOrderByIdentifierAsc(classroom.getId()).stream()
                .map(ClassroomMapper::toAsset)
                .toList();
        return ClassroomMapper.toDetail(classroom, qrResponse, sections, crs, assets);
    }

    private static String blankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
