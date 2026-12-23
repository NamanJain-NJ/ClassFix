import { DashboardPage } from "@/components/app/dashboard-page";
import { UnimplementedFeature } from "@/components/app/unimplemented-feature";
import { WorkerDispatchPanel } from "@/components/worker/worker-dispatch-panel";
import { WorkerDashboard } from "@/components/worker/worker-dashboard";
import { getCurrentSession } from "@/lib/auth/session";

export default async function WorkerWorkPage({
  searchParams,
}: {
  searchParams: Promise<{ queue?: string }>;
}) {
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

  if (session.maintenanceCoordinator) {
    return (
      <DashboardPage title="Assigned Work" description="Track work assigned to technicians and open a ticket to reassign it.">
        <WorkerDispatchPanel initialView="dispatched" />
      </DashboardPage>
    );
  }

  const queue = (await searchParams).queue === "on_hold" ? "on_hold" : "active";

  return (
    <DashboardPage
      title="Assigned Work"
      description="Start repairs, manage blockers, and record the work you complete."
    >
      <WorkerDashboard key={queue} view="assigned" initialQueue={queue} />
    </DashboardPage>
  );
}

