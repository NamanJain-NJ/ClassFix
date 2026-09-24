import { AdminTicketsPanel } from "@/components/admin/admin-tickets-panel";
import { DashboardPage } from "@/components/app/dashboard-page";
import { UnimplementedFeature } from "@/components/app/unimplemented-feature";
import { ButtonLink } from "@/components/ui/button-link";
import { MyTicketsPanel } from "@/components/tickets/my-tickets-panel";
import { getCurrentSession } from "@/lib/auth/session";

import { WorkerDashboard } from "@/components/worker/worker-dashboard";

export default async function TicketsPage() {
  const session = await getCurrentSession();

  if (session?.role === "ADMIN") {
    return (
      <DashboardPage
        title="Ticket Management"
        description="Campus-wide maintenance requests, triage, worker assignment, and status lifecycle."
      >
        <AdminTicketsPanel />
      </DashboardPage>
    );
  }

  if (session?.role === "MAINTENANCE_WORKER") {
    return (
      <DashboardPage
        title="Maintenance Tasks"
        description="Assigned work orders, claimable tasks, and repair history."
      >
        <WorkerDashboard />
      </DashboardPage>
    );
  }

  if (session?.role !== "CR") {
    return (
      <DashboardPage title="Tickets" description="Tickets visible to the signed-in role.">
        <UnimplementedFeature title="Tickets" summary="Administrator ticket queues are not part of this phase." />
        <UnimplementedFeature title="Tickets" summary="Ticket queue is not available for this role." />
      </DashboardPage>
    );
  }


  return (
    <DashboardPage
      title="My tickets"
      description="Reports you submitted for your assigned classrooms."
      actions={
        <ButtonLink href="/app/report" className="w-full justify-center sm:w-auto">
          Report issue
        </ButtonLink>
      }
    >
      <MyTicketsPanel />
    </DashboardPage>
  );
}
