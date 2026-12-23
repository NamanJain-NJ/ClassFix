package in.ac.kiet.classfix.web;

import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.service.TicketAccessService;
import in.ac.kiet.classfix.service.TicketLifecycleService;
import in.ac.kiet.classfix.web.dto.AllowedTransitionResponse;
import in.ac.kiet.classfix.web.dto.AttachmentResponse;
import in.ac.kiet.classfix.web.dto.CreateTicketRequest;
import in.ac.kiet.classfix.web.dto.TicketAssignmentHistoryResponse;
import in.ac.kiet.classfix.web.dto.TicketCategoryResponse;
import in.ac.kiet.classfix.web.dto.TicketNoteRequest;
import in.ac.kiet.classfix.web.dto.TicketResponse;
import in.ac.kiet.classfix.web.dto.TicketTransitionRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/tickets")
public class TicketController {

    private final TicketAccessService ticketAccessService;
    private final TicketLifecycleService ticketLifecycleService;

    public TicketController(
            TicketAccessService ticketAccessService, TicketLifecycleService ticketLifecycleService) {
        this.ticketAccessService = ticketAccessService;
        this.ticketLifecycleService = ticketLifecycleService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TicketResponse create(
            @AuthenticationPrincipal ClassFixUserPrincipal principal, @Valid @RequestBody CreateTicketRequest request) {
        return ticketAccessService.create(principal, request);
    }

    @GetMapping
    public List<TicketResponse> list(@AuthenticationPrincipal ClassFixUserPrincipal principal) {
        return ticketAccessService.list(principal);
    }

    @GetMapping("/categories")
    public List<TicketCategoryResponse> categories() {
        return ticketAccessService.listCategories();
    }

    @GetMapping("/{id}")
    public TicketResponse get(@AuthenticationPrincipal ClassFixUserPrincipal principal, @PathVariable Long id) {
        return ticketAccessService.get(principal, id);
    }

    @GetMapping("/{id}/assignment-history")
    public List<TicketAssignmentHistoryResponse> assignmentHistory(
            @AuthenticationPrincipal ClassFixUserPrincipal principal, @PathVariable Long id) {
        return ticketLifecycleService.getAssignmentHistory(principal, id);
    }

    @GetMapping("/{id}/allowed-transitions")
    public List<AllowedTransitionResponse> allowedTransitions(
            @AuthenticationPrincipal ClassFixUserPrincipal principal, @PathVariable Long id) {
        return ticketLifecycleService.getAllowedTransitions(principal, id);
    }

    @PostMapping("/{id}/transitions")
    public TicketResponse transition(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody TicketTransitionRequest request,
            HttpServletRequest servletRequest) {
        return ticketLifecycleService.executeTransition(principal, id, request, servletRequest.getRemoteAddr());
    }

    @PostMapping("/{id}/verify")
    public TicketResponse verify(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long id,
            @RequestBody(required = false) @Valid TicketNoteRequest request) {
        return ticketAccessService.verify(principal, id, request);
    }

    @PostMapping("/{id}/reject-resolution")
    public TicketResponse rejectResolution(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody TicketNoteRequest request) {
        return ticketAccessService.rejectResolution(principal, id, request);
    }

    @GetMapping("/{id}/attachments/{attachmentId}")
    public ResponseEntity<byte[]> getAttachment(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long id,
            @PathVariable Long attachmentId) {
        var attachment = ticketAccessService.getAttachment(principal, id, attachmentId);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType(attachment.contentType()))
                .header("X-Content-Type-Options", "nosniff")
                .body(attachment.bytes());
    }

    @PostMapping("/{id}/attachments")
    @ResponseStatus(HttpStatus.CREATED)
    public AttachmentResponse uploadAttachment(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file) {
        return ticketAccessService.addAttachment(principal, id, file);
    }
}
