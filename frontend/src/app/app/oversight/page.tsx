import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ui/button-link";
import { AdminTicketsPanel } from "@/components/admin/admin-tickets-panel";
import { WorkerDashboard } from "@/components/worker/worker-dashboard";
import { canManageCampus } from "@/lib/auth/roles";
import { getCurrentSession } from "@/lib/auth/session";
import { DashboardPage } from "@/components/app/dashboard-page";

export default async function TicketOversightPage({
  searchParams,
}: {
  searchParams: Promise<{ queue?: string }>;
}) {
  const session = await getCurrentSession();
  const { queue: requestedQueue } = await searchParams;
  if (session?.maintenanceCoordinator && requestedQueue === "on_hold") {
    redirect("/app/work?queue=on_hold");
  }
  if (session?.role === "MAINTENANCE_WORKER" && !canManageCampus(session)) {
    const queue = requestedQueue === "on_hold" ? "on_hold" : "active";
    return (
      <DashboardPage
        title="Ticket Oversight"
        description="Track your active repairs, QuickFix tasks, and work on hold."
      >
        <WorkerDashboard key={queue} view="oversight" initialQueue={queue} />
      </DashboardPage>
    );
  }

  return (
    <DashboardPage
      title="Campus Ticket Oversight"
      actions={session?.maintenanceCoordinator ? (
        <ButtonLink href="/app/work/dispatch" size="sm">Maintenance dispatch</ButtonLink>
      ) : undefined}
      description="Monitor campus repairs, see who handled each ticket, and follow classroom verification."
    >
      <AdminTicketsPanel />
    </DashboardPage>
  );
}
