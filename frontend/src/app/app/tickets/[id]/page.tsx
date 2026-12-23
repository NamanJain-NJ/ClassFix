import { canManageCampus } from "@/lib/auth/roles";
import { getCurrentSession } from "@/lib/auth/session";
import { DashboardPage } from "@/components/app/dashboard-page";
import { TicketDetailPanel } from "@/components/tickets/ticket-detail-panel";

type TicketDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function TicketDetailPage({ params }: TicketDetailPageProps) {
  const [{ id }, session] = await Promise.all([params, getCurrentSession()]);
  return (
    <DashboardPage
      title="Ticket details"
      description="What was reported and how the work is progressing."
    >
      <TicketDetailPanel
        key={id}
        ticketId={id}
        isAdmin={canManageCampus(session)}
        isWorker={session?.role === "MAINTENANCE_WORKER"}
        currentUserId={session?.id}
      />
    </DashboardPage>
  );
}
