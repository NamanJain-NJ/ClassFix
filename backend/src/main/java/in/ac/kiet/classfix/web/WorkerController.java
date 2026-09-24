package in.ac.kiet.classfix.web;

import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.service.WorkerDashboardService;
import in.ac.kiet.classfix.web.dto.TicketResponse;
import in.ac.kiet.classfix.web.dto.WorkerDashboardResponse;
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

    @PostMapping("/tickets/{id}/claim")
    public TicketResponse claimTicket(
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            @PathVariable Long id,
            HttpServletRequest request) {
        return workerDashboardService.claimTicket(principal, id, request.getRemoteAddr());
    }
}

