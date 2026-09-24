import { DashboardPage } from "@/components/app/dashboard-page";
import { ClassroomListPanel } from "@/components/classrooms/classroom-list-panel";

export default function ClassroomsPage() {
  return (
    <DashboardPage
      title="Classrooms"
      description="Rooms, section mappings, authorized Class Representatives, assets, and printable QR codes."
    >
      <ClassroomListPanel />
    </DashboardPage>
  );
}
