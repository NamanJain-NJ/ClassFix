import { DashboardPage } from "@/components/app/dashboard-page";
import { TicketDetailPanel } from "@/components/tickets/ticket-detail-panel";

type TicketDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function TicketDetailPage({ params }: TicketDetailPageProps) {
  const { id } = await params;
  return (
    <DashboardPage title="Ticket details" description="What was reported and how the work is progressing.">
      <TicketDetailPanel ticketId={id} />
    </DashboardPage>
  );
}
