import { redirect } from "next/navigation";
import { DashboardPage } from "@/components/app/dashboard-page";
import { WorkerProfilePanel } from "@/components/worker/worker-profile-panel";
import { getCurrentSession } from "@/lib/auth/session";

export default async function WorkerProfilePage() {
  const session = await getCurrentSession();
  if (!session) redirect("/access");
  if (session.role !== "MAINTENANCE_WORKER" || session.maintenanceCoordinator) redirect("/app");

  return (
    <DashboardPage title="My profile" description="Your technician account, current assignments, and repair history.">
      <WorkerProfilePanel />
    </DashboardPage>
  );
}
