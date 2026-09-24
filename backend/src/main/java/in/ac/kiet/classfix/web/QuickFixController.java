package in.ac.kiet.classfix.web;

import in.ac.kiet.classfix.domain.QuickFixStatus;
import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.service.QuickFixService;
import in.ac.kiet.classfix.service.TicketAccessService;
import in.ac.kiet.classfix.web.dto.QuickFixCategoryResponse;
import in.ac.kiet.classfix.web.dto.QuickFixRequestResponse;
import in.ac.kiet.classfix.web.dto.ResolveQuickFixRequest;
import in.ac.kiet.classfix.web.dto.ReviewQuickFixRequest;
import in.ac.kiet.classfix.web.dto.VerifyQuickFixRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/quickfix")
public class QuickFixController {

    private final TicketAccessService ticketAccessService;
    private final QuickFixService quickFixService;

    public QuickFixController(TicketAccessService ticketAccessService, QuickFixService quickFixService) {
        this.ticketAccessService = ticketAccessService;
        this.quickFixService = quickFixService;
    }

    @GetMapping("/categories")
    public List<QuickFixCategoryResponse> categories() {
        return ticketAccessService.listQuickFixCategories();
    }

    @GetMapping("/requests")
    public List<QuickFixRequestResponse> listRequests(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @RequestParam(name = "status", required = false) QuickFixStatus status) {
        return quickFixService.listRequests(principal, status);
    }

    @GetMapping("/requests/{id}")
    public QuickFixRequestResponse getById(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long id) {
        return quickFixService.getById(principal, id);
    }

    @GetMapping("/tickets/{ticketId}")
    public QuickFixRequestResponse getForTicket(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long ticketId) {
        return quickFixService.getForTicket(principal, ticketId);
    }

    @PostMapping("/tickets/{ticketId}/request")
    @ResponseStatus(HttpStatus.CREATED)
    public QuickFixRequestResponse requestOnExistingTicket(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long ticketId,
            HttpServletRequest request) {
        return quickFixService.requestQuickFixOnExistingTicket(principal, ticketId, request.getRemoteAddr());
    }

    @PostMapping("/requests/{id}/review")
    public QuickFixRequestResponse review(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody ReviewQuickFixRequest reviewRequest,
            HttpServletRequest request) {
        return quickFixService.reviewRequest(principal, id, reviewRequest, request.getRemoteAddr());
    }

    @PostMapping("/requests/{id}/start")
    public QuickFixRequestResponse startWork(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long id,
            HttpServletRequest request) {
        return quickFixService.startWork(principal, id, request.getRemoteAddr());
    }

    @PostMapping("/requests/{id}/resolve")
    public QuickFixRequestResponse resolve(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody ResolveQuickFixRequest resolveRequest,
            HttpServletRequest request) {
        return quickFixService.resolveRequest(principal, id, resolveRequest, request.getRemoteAddr());
    }

    @PostMapping("/requests/{id}/verify")
    public QuickFixRequestResponse verify(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody VerifyQuickFixRequest verifyRequest,
            HttpServletRequest request) {
        return quickFixService.verifyRequest(principal, id, verifyRequest, request.getRemoteAddr());
    }
}
