package in.ac.kiet.classfix.web;

import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.service.WorkerDashboardService;
import in.ac.kiet.classfix.web.dto.ClassroomAssetResponse;
import in.ac.kiet.classfix.web.dto.DispatchWorkerResponse;
import in.ac.kiet.classfix.web.dto.TicketResponse;
import in.ac.kiet.classfix.web.dto.WorkerDashboardResponse;
import in.ac.kiet.classfix.web.dto.WorkerProfileResponse;
import in.ac.kiet.classfix.web.dto.UpdatePhoneAlertPreferencesRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/worker")
public class WorkerController {

    private final WorkerDashboardService workerDashboardService;

    public WorkerController(WorkerDashboardService workerDashboardService) {
        this.workerDashboardService = workerDashboardService;
    }

    @GetMapping("/profile")
    public WorkerProfileResponse profile(@AuthenticationPrincipal ClassFixUserPrincipal principal) {
        return workerDashboardService.getProfile(principal);
    }

    @PatchMapping("/profile/whatsapp")
    public WorkerProfileResponse updateWhatsappPreferences(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @Valid @RequestBody UpdatePhoneAlertPreferencesRequest request) {
        return workerDashboardService.updateWhatsappPreferences(principal, request);
    }

    @PatchMapping("/profile/sms")
    public WorkerProfileResponse updateSmsPreferences(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @Valid @RequestBody UpdatePhoneAlertPreferencesRequest request) {
        return workerDashboardService.updateSmsPreferences(principal, request);
    }

    @GetMapping("/dashboard")
    public WorkerDashboardResponse getDashboard(@AuthenticationPrincipal ClassFixUserPrincipal principal) {
        return workerDashboardService.getDashboard(principal);
    }

    @GetMapping("/tickets")
    public List<TicketResponse> listTickets(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @RequestParam(value = "queue", required = false) String queue) {
        return workerDashboardService.listQueue(principal, queue);
    }

    @GetMapping("/workers")
    public List<DispatchWorkerResponse> workerDirectory() {
        return workerDashboardService.workerDirectory();
    }

    @GetMapping("/assets")
    public List<ClassroomAssetResponse> listAssets() {
        return workerDashboardService.listAssets();
    }

    @GetMapping("/dispatch/tickets")
    public List<TicketResponse> dispatchQueue(@AuthenticationPrincipal ClassFixUserPrincipal principal) {
        return workerDashboardService.dispatchQueue(principal);
    }

    @GetMapping("/dispatch/workers")
    public List<DispatchWorkerResponse> dispatchCandidates(@AuthenticationPrincipal ClassFixUserPrincipal principal) {
        return workerDashboardService.dispatchCandidates(principal);
    }

    @PostMapping("/tickets/{id}/claim")
    public TicketResponse claimTicket(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long id,
            HttpServletRequest request) {
        return workerDashboardService.claimTicket(principal, id, request.getRemoteAddr());
    }
}

