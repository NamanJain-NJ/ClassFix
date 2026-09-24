import { DashboardPage } from "@/components/app/dashboard-page";
import { ClassroomDetailPanel } from "@/components/classrooms/classroom-detail-panel";

type ClassroomDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ClassroomDetailPage({ params }: ClassroomDetailPageProps) {
  const { id } = await params;
  return (
    <DashboardPage title="Classroom" description="Assignments, assets, and QR administration for this room.">
      <ClassroomDetailPanel classroomId={id} />
    </DashboardPage>
  );
}
