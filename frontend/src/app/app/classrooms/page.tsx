import { DashboardPage } from "@/components/app/dashboard-page";
import { ClassroomListPanel } from "@/components/classrooms/classroom-list-panel";
import { canManageCampus } from "@/lib/auth/roles";
import { getCurrentSession } from "@/lib/auth/session";

export default async function ClassroomsPage() {
  const session = await getCurrentSession();
  return (
    <DashboardPage
      title="Classrooms"
      description="Rooms, section mappings, authorized Class Representatives, assets, and printable QR codes."
    >
      <ClassroomListPanel canCreatePrograms={canManageCampus(session)} />
    </DashboardPage>
  );
}
