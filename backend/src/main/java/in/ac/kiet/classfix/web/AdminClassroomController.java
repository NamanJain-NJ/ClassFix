package in.ac.kiet.classfix.web;

import in.ac.kiet.classfix.security.ClassFixUserPrincipal;
import in.ac.kiet.classfix.service.AdminClassroomService;
import in.ac.kiet.classfix.web.dto.AssetResponse;
import in.ac.kiet.classfix.web.dto.ClassroomAssetResponse;
import in.ac.kiet.classfix.web.dto.AssignCrRequest;
import in.ac.kiet.classfix.web.dto.AssignSectionRequest;
import in.ac.kiet.classfix.web.dto.ClassroomDetailResponse;
import in.ac.kiet.classfix.web.dto.ClassroomQrResponse;
import in.ac.kiet.classfix.web.dto.CreateAssetRequest;
import in.ac.kiet.classfix.web.dto.CrAssignmentResponse;
import in.ac.kiet.classfix.web.dto.CreateClassroomRequest;
import in.ac.kiet.classfix.web.dto.SectionSummaryResponse;
import in.ac.kiet.classfix.web.dto.ProgramSummaryResponse;
import in.ac.kiet.classfix.web.dto.DepartmentSummaryResponse;
import in.ac.kiet.classfix.web.dto.UpdateAssetRequest;
import in.ac.kiet.classfix.web.dto.UpdateClassroomRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class AdminClassroomController {

    private final AdminClassroomService adminClassroomService;

    public AdminClassroomController(AdminClassroomService adminClassroomService) {
        this.adminClassroomService = adminClassroomService;
    }

    @GetMapping("/classrooms")
    public List<ClassroomDetailResponse> list() {
        return adminClassroomService.list();
    }

    @GetMapping("/classrooms/assignable-crs")
    public List<CrAssignmentResponse> assignableCrs() {
        return adminClassroomService.listAssignableCrs();
    }

    @GetMapping("/classrooms/{id}")
    public ClassroomDetailResponse get(@PathVariable Long id) {
        return adminClassroomService.get(id);
    }

    @GetMapping("/classrooms/programs")
    public List<ProgramSummaryResponse> programs() {
        return adminClassroomService.listPrograms();
    }

    @GetMapping("/classrooms/departments")
    public List<DepartmentSummaryResponse> departments() {
        return adminClassroomService.listDepartments();
    }

    @PostMapping({"/classrooms", "/classrooms/setup"})
    @ResponseStatus(HttpStatus.CREATED)
    public ClassroomDetailResponse create(
            @Valid @RequestBody CreateClassroomRequest request,
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            HttpServletRequest httpRequest) {
        return adminClassroomService.create(request, principal, clientIp(httpRequest));
    }

    @PatchMapping("/classrooms/{id}")
    public ClassroomDetailResponse update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateClassroomRequest request,
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            HttpServletRequest httpRequest) {
        return adminClassroomService.update(id, request, principal.getId(), clientIp(httpRequest));
    }

    @DeleteMapping("/classrooms/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @PathVariable Long id,
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            HttpServletRequest httpRequest) {
        adminClassroomService.delete(id, principal.getId(), clientIp(httpRequest));
    }

    @PostMapping("/classrooms/{id}/qr")
    public ClassroomQrResponse rotateQr(
            @PathVariable Long id,
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            HttpServletRequest httpRequest) {
        return adminClassroomService.rotateQr(id, principal.getId(), clientIp(httpRequest));
    }

    @PostMapping("/classrooms/{id}/qr/revoke")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revokeQr(
            @PathVariable Long id,
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            HttpServletRequest httpRequest) {
        adminClassroomService.revokeQr(id, principal.getId(), clientIp(httpRequest));
    }

    @PostMapping("/classrooms/{id}/sections")
    public ClassroomDetailResponse assignSection(
            @PathVariable Long id,
            @Valid @RequestBody AssignSectionRequest request,
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            HttpServletRequest httpRequest) {
        return adminClassroomService.assignSection(id, request, principal.getId(), clientIp(httpRequest));
    }

    @PostMapping("/classrooms/{id}/crs")
    public ClassroomDetailResponse assignCr(
            @PathVariable Long id,
            @Valid @RequestBody AssignCrRequest request,
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            HttpServletRequest httpRequest) {
        return adminClassroomService.assignCr(id, request, principal.getId(), clientIp(httpRequest));
    }

    @DeleteMapping("/classrooms/{id}/crs/{userId}")
    public ClassroomDetailResponse unassignCr(
            @PathVariable Long id,
            @PathVariable Long userId,
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            HttpServletRequest httpRequest) {
        return adminClassroomService.unassignCr(id, userId, principal.getId(), clientIp(httpRequest));
    }

    @PostMapping("/classrooms/{id}/assets")
    public ClassroomDetailResponse addAsset(
            @PathVariable Long id,
            @Valid @RequestBody CreateAssetRequest request,
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            HttpServletRequest httpRequest) {
        return adminClassroomService.addAsset(id, request, principal.getId(), clientIp(httpRequest));
    }

    @PatchMapping("/assets/{id}")
    public AssetResponse updateAsset(
            @PathVariable Long id,
            @Valid @RequestBody UpdateAssetRequest request,
            @AuthenticationPrincipal ClassFixUserPrincipal principal,
            HttpServletRequest httpRequest) {
        var asset = adminClassroomService.updateAsset(id, request, principal.getId(), clientIp(httpRequest));
        return new AssetResponse(
                String.valueOf(asset.getId()), asset.getAssetType(), asset.getIdentifier(), asset.getStatus().name());
    }

    @GetMapping("/sections")
    public List<SectionSummaryResponse> sections() {
        return adminClassroomService.listSections();
    }

    @GetMapping("/assets")
    public List<ClassroomAssetResponse> assets() {
        return adminClassroomService.listAssets();
    }

    private static String clientIp(HttpServletRequest request) {
        return request.getRemoteAddr();
    }
}

