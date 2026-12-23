import { DashboardPage } from "@/components/app/dashboard-page";
import { QuickFixPanel } from "@/components/quickfix/quickfix-panel";
import { getCurrentSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export default async function QuickFixPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/access");
  }

  const role = session.role;
  if (role === "ADMIN") redirect("/app/oversight");
  const pageTitle =
    role === "CR"
      ? "QuickFix"
      : "QuickFix Repairs";

  const pageDescription = session.maintenanceCoordinator
    ? "Review urgent classroom issues, assign technicians, and track their progress."
    : role === "CR"
      ? "Rapid reporting and verification for minor classroom equipment issues."
      : "Accept and repair urgent classroom equipment issues.";

  return (
    <DashboardPage title={pageTitle} description={pageDescription}>
      <QuickFixPanel
        userRole={role}
        currentUserId={session.id}
        maintenanceCoordinator={session.maintenanceCoordinator}
        maintenanceDispatchActive={session.maintenanceDispatchActive}
      />
    </DashboardPage>
  );
}
