package in.ac.kiet.classfix.web;

import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.service.CrOverviewService;
import in.ac.kiet.classfix.web.dto.CrOverviewResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/cr")
public class CrController {

    private final CrOverviewService crOverviewService;

    public CrController(CrOverviewService crOverviewService) {
        this.crOverviewService = crOverviewService;
    }

    @GetMapping("/overview")
    public CrOverviewResponse overview(@AuthenticationPrincipal ClassFixUserPrincipal principal) {
        return crOverviewService.overview(principal);
    }
}
