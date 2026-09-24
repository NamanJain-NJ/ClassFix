package in.ac.kiet.classfix.web;

import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.service.ClassroomQueryService;
import in.ac.kiet.classfix.web.dto.ClassroomSummaryResponse;
import in.ac.kiet.classfix.web.dto.QrClassroomResponse;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/classrooms")
public class ClassroomController {

    private final ClassroomQueryService classroomQueryService;

    public ClassroomController(ClassroomQueryService classroomQueryService) {
        this.classroomQueryService = classroomQueryService;
    }

    @GetMapping
    public List<ClassroomSummaryResponse> list(@AuthenticationPrincipal ClassFixUserPrincipal principal) {
        return classroomQueryService.listVisible(principal);
    }

    @GetMapping("/by-qr/{token}")
    public QrClassroomResponse byQr(
            @AuthenticationPrincipal ClassFixUserPrincipal principal, @PathVariable String token) {
        return classroomQueryService.resolveQr(principal, token);
    }

    @GetMapping("/{id}")
    public ClassroomSummaryResponse get(
            @AuthenticationPrincipal ClassFixUserPrincipal principal, @PathVariable Long id) {
        return classroomQueryService.getVisible(principal, id);
    }

    @GetMapping("/{id}/assets")
    public List<in.ac.kiet.classfix.web.dto.AssetResponse> assets(
            @AuthenticationPrincipal ClassFixUserPrincipal principal, @PathVariable Long id) {
        return classroomQueryService.listAssets(principal, id);
    }
}
