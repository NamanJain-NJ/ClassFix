import { DashboardPage } from "@/components/app/dashboard-page";
import { UnimplementedFeature } from "@/components/app/unimplemented-feature";
import { WorkerDashboard } from "@/components/worker/worker-dashboard";
import { getCurrentSession } from "@/lib/auth/session";

export default async function WorkerWorkPage() {
  const session = await getCurrentSession();

  if (session?.role !== "MAINTENANCE_WORKER") {
    return (
      <DashboardPage
        title="Assigned Work"
        description="Maintenance task queues and repair operations."
      >
        <UnimplementedFeature
          title="Restricted Access"
          summary="The assigned work view is reserved for authorized maintenance workers."
        />
      </DashboardPage>
    );
  }

  return (
    <DashboardPage
      title="Maintenance Tasks"
      description="View assigned work orders, claim new tickets, update progress, and log resolutions."
    >
      <WorkerDashboard />
    </DashboardPage>
  );
}

