package in.ac.kiet.classfix.service;

import in.ac.kiet.classfix.domain.Asset;
import in.ac.kiet.classfix.domain.Classroom;
import in.ac.kiet.classfix.domain.ClassroomAssignment;
import in.ac.kiet.classfix.domain.ClassroomQr;
import in.ac.kiet.classfix.domain.CrClassroomAssignment;
import in.ac.kiet.classfix.domain.Section;
import in.ac.kiet.classfix.web.dto.AssetResponse;
import in.ac.kiet.classfix.web.dto.ClassroomDetailResponse;
import in.ac.kiet.classfix.web.dto.ClassroomQrResponse;
import in.ac.kiet.classfix.web.dto.ClassroomSummaryResponse;
import in.ac.kiet.classfix.web.dto.CrAssignmentResponse;
import in.ac.kiet.classfix.web.dto.QrClassroomResponse;
import in.ac.kiet.classfix.web.dto.SectionAssignmentResponse;
import in.ac.kiet.classfix.web.dto.SectionSummaryResponse;
import java.time.format.DateTimeFormatter;
import java.util.List;

final class ClassroomMapper {

    private ClassroomMapper() {}

    static ClassroomSummaryResponse toSummary(Classroom classroom) {
        return toSummary(classroom, null);
    }

    static ClassroomSummaryResponse toSummary(Classroom classroom, ClassroomAssignment current) {
        String departmentName = null;
        String programName = null;
        String yearLabel = null;
        String sectionName = null;
        if (current != null) {
            var section = current.getSection();
            var program = section.getProgram();
            departmentName = program.getDepartment().getName();
            programName = program.getName();
            yearLabel = section.getYearLabel();
            sectionName = section.getName();
        }
        return new ClassroomSummaryResponse(
                String.valueOf(classroom.getId()),
                classroom.getCode(),
                classroom.getLabel(),
                classroom.getBuilding(),
                classroom.getFloor(),
                classroom.isActive(),
                departmentName,
                programName,
                yearLabel,
                sectionName);
    }

    static QrClassroomResponse toQrClassroom(Classroom classroom) {
        return new QrClassroomResponse(
                String.valueOf(classroom.getId()),
                classroom.getCode(),
                classroom.getLabel(),
                classroom.getBuilding(),
                classroom.getFloor());
    }

    static ClassroomQrResponse toQr(ClassroomQr qr, String scanUrl) {
        if (qr == null) {
            return null;
        }
        return new ClassroomQrResponse(
                qr.getToken(), scanUrl, qr.getCreatedAt() == null ? null : qr.getCreatedAt().toString());
    }

    static SectionSummaryResponse toSection(Section section) {
        return new SectionSummaryResponse(
                String.valueOf(section.getId()),
                section.getProgram().getCode(),
                section.getYearLabel(),
                section.getName());
    }

    static SectionAssignmentResponse toSectionAssignment(ClassroomAssignment assignment) {
        Section section = assignment.getSection();
        return new SectionAssignmentResponse(
                String.valueOf(assignment.getId()),
                String.valueOf(section.getId()),
                section.getProgram().getCode(),
                section.getYearLabel(),
                section.getName(),
                assignment.getEffectiveFrom().toString(),
                assignment.getEffectiveTo() == null ? null : assignment.getEffectiveTo().format(DateTimeFormatter.ISO_DATE));
    }

    static CrAssignmentResponse toCr(CrClassroomAssignment assignment) {
        return new CrAssignmentResponse(
                String.valueOf(assignment.getUser().getId()),
                assignment.getUser().getDisplayName(),
                assignment.getUser().getEmail());
    }

    static AssetResponse toAsset(Asset asset) {
        return new AssetResponse(
                String.valueOf(asset.getId()), asset.getAssetType(), asset.getIdentifier(), asset.getStatus().name());
    }

    static ClassroomDetailResponse toDetail(
            Classroom classroom,
            ClassroomQrResponse qr,
            List<SectionAssignmentResponse> sections,
            List<CrAssignmentResponse> crs,
            List<AssetResponse> assets) {
        return new ClassroomDetailResponse(
                String.valueOf(classroom.getId()),
                classroom.getCode(),
                classroom.getLabel(),
                classroom.getBuilding(),
                classroom.getFloor(),
                classroom.isActive(),
                qr,
                sections,
                crs,
                assets);
    }
}
