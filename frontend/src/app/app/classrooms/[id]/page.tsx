import { DashboardPage } from "@/components/app/dashboard-page";
import { ClassroomDetailPanel } from "@/components/classrooms/classroom-detail-panel";
import { getCurrentSession } from "@/lib/auth/session";

type ClassroomDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ClassroomDetailPage({ params }: ClassroomDetailPageProps) {
  const [{ id }, session] = await Promise.all([params, getCurrentSession()]);
  return (
    <DashboardPage title="Classroom" description="Assignments, assets, and QR administration for this room.">
      <ClassroomDetailPanel classroomId={id} canDelete={session?.role === "ADMIN"} />
    </DashboardPage>
  );
}
