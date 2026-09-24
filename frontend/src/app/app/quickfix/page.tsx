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
  const pageTitle =
    role === "CR"
      ? "QuickFix"
      : role === "MAINTENANCE_WORKER"
        ? "QuickFix Dispatch & Repairs"
        : "QuickFix Operations";

  const pageDescription =
    role === "CR"
      ? "Rapid reporting and verification for minor classroom equipment issues."
      : role === "MAINTENANCE_WORKER"
        ? "Review, accept, and perform rapid intervention repairs for classrooms."
        : "Institution-wide QuickFix requests, review dispatch, and status monitoring.";

  return (
    <DashboardPage title={pageTitle} description={pageDescription}>
      <QuickFixPanel userRole={role} />
    </DashboardPage>
  );
}
