import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { DashboardPage } from "@/components/app/dashboard-page";
import { UnimplementedFeature } from "@/components/app/unimplemented-feature";
import { CrDashboard } from "@/components/tickets/cr-dashboard";
import { WorkerDashboard } from "@/components/worker/worker-dashboard";
import { CoordinatorOverview } from "@/components/worker/coordinator-overview";
import { getCurrentSession } from "@/lib/auth/session";

import { sessionRoleLabel } from "@/lib/auth/roles";

export default async function AppHomePage() {
  const session = await getCurrentSession();
  const roleLabel = session ? sessionRoleLabel(session) : "signed-in user";

  if (session?.maintenanceCoordinator) {
    return (
      <DashboardPage
        title="Maintenance Coordination"
        description="Dispatch classroom repairs, review completed work, and manage workers and equipment."
      >
        <CoordinatorOverview />
      </DashboardPage>
    );
  }

  if (session?.role === "ADMIN") {
    return (
      <DashboardPage
        title="System Administration"
        description="Manage campus accounts, classrooms and assets, and track maintenance across campus."
      >
        <AdminDashboard />
      </DashboardPage>
    );
  }

  if (session?.role === "CR") {
    return (
      <DashboardPage
        title={`Welcome, ${session.displayName}`}
        description="See your classroom, report problems, and follow maintenance tickets."
      >
        <CrDashboard />
      </DashboardPage>
    );
  }

  if (session?.role === "MAINTENANCE_WORKER") {
    return (
      <DashboardPage
        title="Maintenance Overview"
        description="Check your workload and see which repairs need attention."
      >
        <WorkerDashboard view="overview" />
      </DashboardPage>
    );
  }

  return (
    <DashboardPage
      title={session ? `Welcome, ${session.displayName}` : "Overview"}
      description={`You are signed in as ${roleLabel}.`}
    >
      <UnimplementedFeature
        title="Overview"
        summary="User home screen is not available for this role."
      />
    </DashboardPage>
  );

}
