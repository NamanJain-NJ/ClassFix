package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.domain.Asset;
import in.ac.kiet.classfix.domain.AssetStatus;
import in.ac.kiet.classfix.domain.Attachment;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.QuickFixCategory;
import in.ac.kiet.classfix.domain.Ticket;
import in.ac.kiet.classfix.domain.TicketCategory;
import in.ac.kiet.classfix.domain.TicketChannel;
import in.ac.kiet.classfix.domain.TicketEvent;
import in.ac.kiet.classfix.domain.TicketStatus;
import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.repository.AssetRepository;
import in.ac.kiet.classfix.repository.AttachmentRepository;
import in.ac.kiet.classfix.repository.QuickFixCategoryRepository;
import in.ac.kiet.classfix.repository.TicketAssignmentRepository;
import in.ac.kiet.classfix.repository.TicketCategoryRepository;
import in.ac.kiet.classfix.repository.TicketEventRepository;
import in.ac.kiet.classfix.repository.TicketRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.web.dto.AttachmentResponse;
import in.ac.kiet.classfix.web.dto.CreateTicketRequest;
import in.ac.kiet.classfix.web.dto.QuickFixCategoryResponse;
import in.ac.kiet.classfix.web.dto.TicketCategoryResponse;
import in.ac.kiet.classfix.web.dto.TicketNoteRequest;
import in.ac.kiet.classfix.web.dto.TicketResponse;
import in.ac.kiet.classfix.web.dto.TicketTransitionRequest;
import java.io.IOException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class TicketAccessService {

    private final TicketRepository ticketRepository;
    private final TicketEventRepository ticketEventRepository;
    private final UserRepository userRepository;
    private final QuickFixCategoryRepository quickFixCategoryRepository;
    private final ClassroomAuthorizationService classroomAuthorizationService;
    private final TicketCategoryRepository ticketCategoryRepository;
    private final AssetRepository assetRepository;
    private final AttachmentRepository attachmentRepository;
    private final JdbcTemplate jdbcTemplate;
    private final TicketLifecycleService ticketLifecycleService;
    private final TicketAssignmentRepository ticketAssignmentRepository;
    private final QuickFixService quickFixService;
    private final NotificationService notificationService;

    public TicketAccessService(
            TicketRepository ticketRepository,
            TicketEventRepository ticketEventRepository,
            UserRepository userRepository,
            QuickFixCategoryRepository quickFixCategoryRepository,
            ClassroomAuthorizationService classroomAuthorizationService,
            TicketCategoryRepository ticketCategoryRepository,
            AssetRepository assetRepository,
            AttachmentRepository attachmentRepository,
            JdbcTemplate jdbcTemplate,
            TicketLifecycleService ticketLifecycleService,
            TicketAssignmentRepository ticketAssignmentRepository,
            QuickFixService quickFixService,
            NotificationService notificationService) {
        this.ticketRepository = ticketRepository;
        this.ticketEventRepository = ticketEventRepository;
        this.userRepository = userRepository;
        this.quickFixCategoryRepository = quickFixCategoryRepository;
        this.classroomAuthorizationService = classroomAuthorizationService;
        this.ticketCategoryRepository = ticketCategoryRepository;
        this.assetRepository = assetRepository;
        this.attachmentRepository = attachmentRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.ticketLifecycleService = ticketLifecycleService;
        this.ticketAssignmentRepository = ticketAssignmentRepository;
        this.quickFixService = quickFixService;
        this.notificationService = notificationService;
    }


    @PreAuthorize("hasRole('CR')")
    @Transactional
    public TicketResponse create(ClassFixUserPrincipal principal, CreateTicketRequest request) {
        Long classroomId = parseId(request.classroomId());
        Classroom classroom = classroomAuthorizationService.requireClassroom(classroomId);
        classroomAuthorizationService.requireActiveAssignedCr(principal.getId(), classroom);
        User reporter = requireUser(principal.getId());

        TicketChannel channel = request.channel() == null ? TicketChannel.STANDARD : request.channel();
        String resolvedCategory = resolveCategory(channel, request.category());

        // Handle duplicate submissions where practical: check identical report in last 2 minutes
        Instant duplicateThreshold = Instant.now().minus(2, ChronoUnit.MINUTES);
        if (ticketRepository
                .findTopByReporter_IdAndClassroom_IdAndCategoryAndDescriptionAndCreatedAtAfterOrderByCreatedAtDesc(
                        reporter.getId(), classroom.getId(), resolvedCategory, request.description().trim(), duplicateThreshold)
                .isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "duplicate_ticket_submission");
        }

        // Validate and link affected asset if provided
        Asset asset = null;
        if (request.assetId() != null && !request.assetId().isBlank()) {
            Long assetId = parseId(request.assetId());
            asset = assetRepository
                    .findByIdAndClassroom_Id(assetId, classroom.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_asset"));
            if (asset.getStatus() != AssetStatus.ACTIVE) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "asset_not_active");
            }
        }

        Ticket ticket = new Ticket();
        ticket.setClassroom(classroom);
        ticket.setReporter(reporter);
        ticket.setCategory(resolvedCategory);
        ticket.setAsset(asset);
        ticket.setPriority(request.priority());
        ticket.setChannel(channel);
        ticket.setStatus(TicketStatus.SUBMITTED);
        ticket.setDescription(request.description().trim());
        ticketRepository.save(ticket);

        // Record ticket submission history
        TicketEvent event = new TicketEvent();
        event.setTicket(ticket);
        event.setFromStatus(null);
        event.setToStatus(TicketStatus.SUBMITTED);
        event.setActor(reporter);
        event.setNote("Report submitted");
        ticketEventRepository.save(event);

        if (channel == TicketChannel.QUICKFIX) {
            quickFixService.createRequestForTicket(ticket, reporter);
        } else {
            notificationService.notifyTicketSubmitted(ticket);
        }

        return ticketLifecycleService.toResponse(ticket);
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> list(ClassFixUserPrincipal principal) {
        if (principal.canManageCampus()) {
            return ticketRepository.findAllWithClassroom().stream()
                    .map(ticketLifecycleService::toResponse)
                    .toList();
        }
        if (principal.getRole() != UserRole.CR) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
        return ticketRepository.findByReporterIdWithClassroom(principal.getId()).stream()
                .map(ticketLifecycleService::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public TicketResponse get(ClassFixUserPrincipal principal, Long ticketId) {
        Ticket ticket = ticketLifecycleService.requireVisibleTicket(principal, ticketId);
        return ticketLifecycleService.toResponse(ticket);
    }

    @PreAuthorize("hasRole('CR')")
    @Transactional
    public TicketResponse verify(ClassFixUserPrincipal principal, Long ticketId, TicketNoteRequest request) {
        return ticketLifecycleService.executeTransition(
                principal,
                ticketId,
                new TicketTransitionRequest(TicketStatus.VERIFIED, optionalNote(request, "Confirmed")),
                null);
    }

    @PreAuthorize("hasRole('CR')")
    @Transactional
    public TicketResponse rejectResolution(ClassFixUserPrincipal principal, Long ticketId, TicketNoteRequest request) {
        String note = request == null || request.note() == null ? "" : request.note().trim();
        if (note.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "note_required");
        }
        return ticketLifecycleService.executeTransition(
                principal,
                ticketId,
                new TicketTransitionRequest(TicketStatus.REJECTED_RESOLUTION, note),
                null);
    }

    @PreAuthorize("hasAnyRole('CR','ADMIN','MAINTENANCE_WORKER')")
    @Transactional(readOnly = true)
    public List<TicketCategoryResponse> listCategories() {
        return ticketCategoryRepository.findByActiveTrueOrderByDisplayOrderAsc().stream()
                .map(category -> new TicketCategoryResponse(category.getCode(), category.getLabel()))
                .toList();
    }

    @PreAuthorize("hasAnyRole('CR','ADMIN')")
    @Transactional(readOnly = true)
    public List<QuickFixCategoryResponse> listQuickFixCategories() {
        return quickFixCategoryRepository.findByActiveTrueOrderByLabelAsc().stream()
                .map(category -> new QuickFixCategoryResponse(category.getCode(), category.getLabel()))
                .toList();
    }

    @PreAuthorize("hasAnyRole('CR','ADMIN','MAINTENANCE_WORKER')")
    @Transactional
    public AttachmentResponse addAttachment(
            ClassFixUserPrincipal principal, Long ticketId, MultipartFile file) {
        if (principal.canManageCampus()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
        Ticket ticket = ticketLifecycleService.requireVisibleTicket(principal, ticketId);
        if (principal.getRole() == UserRole.MAINTENANCE_WORKER
                && !ticketAssignmentRepository.existsByTicket_IdAndWorker_IdAndEndedAtIsNull(ticket.getId(), principal.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "forbidden");
        }
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "file_empty");
        }

        String contentType = file.getContentType();
        if (contentType == null
                || (!contentType.equals("image/jpeg")
                        && !contentType.equals("image/png")
                        && !contentType.equals("image/webp"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_file_type");
        }
        if (file.getSize() > 5 * 1024 * 1024) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "file_too_large");
        }

        String rawFilename = file.getOriginalFilename() == null ? "photo.jpg" : file.getOriginalFilename();
        String safeName = rawFilename.replaceAll("[^a-zA-Z0-9._-]", "_");
        String storedKey = UUID.randomUUID() + "-" + safeName;
        if (storedKey.length() > 80) {
            storedKey = storedKey.substring(0, 80);
        }

        byte[] imageBytes;
        try {
            imageBytes = file.getBytes();
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "attachment_read_failed", ex);
        }

        Attachment attachment = new Attachment();
        attachment.setTicket(ticket);
        attachment.setOriginalFilename(rawFilename);
        attachment.setContentType(contentType);
        attachment.setStoredKey(storedKey);
        attachment.setByteSize(file.getSize());
        attachmentRepository.saveAndFlush(attachment);
        jdbcTemplate.update(
                "INSERT INTO attachment_contents (attachment_id, image_bytes) VALUES (?, ?)",
                attachment.getId(), imageBytes);

        return new AttachmentResponse(
                String.valueOf(attachment.getId()),
                attachment.getOriginalFilename(),
                attachment.getContentType(),
                attachment.getByteSize(),
                "/api/tickets/" + ticket.getId() + "/attachments/" + attachment.getId());
    }

    public record AttachmentContent(String contentType, byte[] bytes) {}

    @PreAuthorize("hasAnyRole('CR','ADMIN','MAINTENANCE_WORKER')")
    @Transactional(readOnly = true)
    public AttachmentContent getAttachment(ClassFixUserPrincipal principal, Long ticketId, Long attachmentId) {
        ticketLifecycleService.requireVisibleTicket(principal, ticketId);
        return jdbcTemplate.query(
                        """
                        SELECT a.content_type, c.image_bytes
                        FROM attachments a
                        JOIN attachment_contents c ON c.attachment_id = a.id
                        WHERE a.ticket_id = ? AND a.id = ?
                        """,
                        (rs, row) -> new AttachmentContent(rs.getString("content_type"), rs.getBytes("image_bytes")),
                        ticketId, attachmentId)
                .stream()
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "attachment_not_found"));
    }

    private User requireUser(Long id) {
        return userRepository
                .findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "unauthorized"));
    }

    private String resolveCategory(TicketChannel channel, String rawCategory) {
        String category = rawCategory == null ? "" : rawCategory.trim();
        if (category.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_request");
        }
        if (channel == TicketChannel.QUICKFIX) {
            QuickFixCategory policy = quickFixCategoryRepository
                    .findByCodeAndActiveTrue(category.toUpperCase())
                    .or(() -> quickFixCategoryRepository.findByCodeAndActiveTrue(category))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_quickfix_category"));
            return policy.getCode();
        }

        // Standard issue category
        return ticketCategoryRepository
                .findByCodeAndActiveTrue(category.toUpperCase())
                .or(() -> ticketCategoryRepository.findByCodeAndActiveTrue(category))
                .map(TicketCategory::getCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_category"));
    }

    private static String optionalNote(TicketNoteRequest request, String fallback) {
        if (request == null || request.note() == null || request.note().isBlank()) {
            return fallback;
        }
        return request.note().trim();
    }

    private static Long parseId(String value) {
        try {
            return Long.valueOf(value);
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_request");
        }
    }
}
