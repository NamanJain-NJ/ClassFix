import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { DashboardPage } from "@/components/app/dashboard-page";
import { UnimplementedFeature } from "@/components/app/unimplemented-feature";
import { CrDashboard } from "@/components/tickets/cr-dashboard";
import { WorkerDashboard } from "@/components/worker/worker-dashboard";
import { getCurrentSession } from "@/lib/auth/session";

import { ROLE_LABELS } from "@/lib/auth/roles";

export default async function AppHomePage() {
  const session = await getCurrentSession();
  const roleLabel = session ? ROLE_LABELS[session.role] : "signed-in user";

  if (session?.role === "ADMIN") {
    return (
      <DashboardPage
        title={`Welcome, ${session.displayName}`}
        description="Centralized administration over campus accounts, classrooms, equipment, and maintenance operations."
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
        title={`Welcome, ${session.displayName}`}
        description="Manage assigned repairs, claim tasks, track progress, and record resolutions."
      >
        <WorkerDashboard />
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
