import { redirect } from "next/navigation";
import { DashboardPage } from "@/components/app/dashboard-page";
import { ButtonLink } from "@/components/ui/button-link";
import { MyTicketsPanel } from "@/components/tickets/my-tickets-panel";
import { canManageCampus } from "@/lib/auth/roles";
import { getCurrentSession } from "@/lib/auth/session";

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const session = await getCurrentSession();

  if (canManageCampus(session)) redirect("/app/oversight");

  if (session?.role === "MAINTENANCE_WORKER") {
    const { view } = await searchParams;
    redirect(view === "history" ? "/app/repair-tickets?view=history" : "/app/repair-tickets");
  }

  if (!session) redirect("/access");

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
