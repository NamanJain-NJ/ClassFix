import { DashboardPage } from "@/components/app/dashboard-page";
import { WorkerDispatchPanel } from "@/components/worker/worker-dispatch-panel";
import { getCurrentSession } from "@/lib/auth/session";
import { WorkerDashboard } from "@/components/worker/worker-dashboard";

export default async function RepairTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const session = await getCurrentSession();
  if (session?.maintenanceCoordinator) {
    return (
      <DashboardPage title="Repair Tickets" description="Review technician repairs and send them to the reporting CR for verification.">
        <WorkerDispatchPanel initialView="review" />
      </DashboardPage>
    );
  }

  const view = (await searchParams).view === "history" ? "history" : "available";

  return (
    <DashboardPage title="Repair Tickets" description="Find work you can claim and review your recent repairs.">
      <WorkerDashboard key={view} view="tickets" initialTicketView={view} />
    </DashboardPage>
  );
}
