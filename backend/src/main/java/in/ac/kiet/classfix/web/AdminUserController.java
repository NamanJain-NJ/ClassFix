package in.ac.kiet.classfix.web;

import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.service.AdminUserService;
import in.ac.kiet.classfix.web.dto.AssignedTicketSummary;
import in.ac.kiet.classfix.web.dto.CreateUserRequest;
import in.ac.kiet.classfix.web.dto.ResetPasswordRequest;
import in.ac.kiet.classfix.web.dto.UpdateUserRequest;
import in.ac.kiet.classfix.web.dto.UpdateUserStatusRequest;
import in.ac.kiet.classfix.web.dto.UserDetailResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/users")
public class AdminUserController {

    private final AdminUserService adminUserService;

    public AdminUserController(AdminUserService adminUserService) {
        this.adminUserService = adminUserService;
    }

    @GetMapping
    public List<UserDetailResponse> list(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @RequestParam(value = "query", required = false) String query,
            @RequestParam(value = "role", required = false) String role,
            @RequestParam(value = "status", required = false) String status) {
        return adminUserService.listUsers(principal, query, role, status);
    }

    @GetMapping("/{id}")
    public UserDetailResponse get(@AuthenticationPrincipal ClassFixUserPrincipal principal, @PathVariable Long id) {
        return adminUserService.getUser(principal, id);
    }

    @GetMapping("/{id}/assigned-tickets")
    public List<AssignedTicketSummary> assignedTickets(@PathVariable Long id) {
        return adminUserService.listAssignedTickets(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserDetailResponse create(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @Valid @RequestBody CreateUserRequest request,
            HttpServletRequest httpRequest) {
        return adminUserService.createUser(principal, request, httpRequest.getRemoteAddr());
    }

    @PatchMapping("/{id}")
    public UserDetailResponse update(
            @PathVariable Long id,
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @Valid @RequestBody UpdateUserRequest request,
            HttpServletRequest httpRequest) {
        return adminUserService.updateUser(principal, id, request, httpRequest.getRemoteAddr());
    }

    @PatchMapping("/{id}/status")
    public UserDetailResponse updateStatus(
            @PathVariable Long id,
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @Valid @RequestBody UpdateUserStatusRequest request,
            HttpServletRequest httpRequest) {
        return adminUserService.updateStatus(principal, id, request.status(), httpRequest.getRemoteAddr());
    }

    @PostMapping("/{id}/reset-password")
    public UserDetailResponse resetPassword(
            @PathVariable Long id,
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @Valid @RequestBody ResetPasswordRequest request,
            HttpServletRequest httpRequest) {
        return adminUserService.resetPassword(principal, id, request, httpRequest.getRemoteAddr());
    }
}
