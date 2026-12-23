import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { DashboardPage } from "@/components/app/dashboard-page";
import { WorkerDispatchPanel } from "@/components/worker/worker-dispatch-panel";

export default async function DispatchPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/access");
  if (!session.maintenanceCoordinator) redirect("/app");
  return (
    <DashboardPage
      title="Maintenance Dispatch"
      description="Assign incoming classroom repairs and follow the tickets you dispatched."
    >
      <WorkerDispatchPanel />
    </DashboardPage>
  );
}
