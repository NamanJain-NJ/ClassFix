import { redirect } from "next/navigation";
import { AdminUserManagementPanel } from "@/components/admin/admin-user-management-panel";
import { DashboardPage } from "@/components/app/dashboard-page";
import { canManageCampus } from "@/lib/auth/roles";
import { getCurrentSession } from "@/lib/auth/session";

export default async function AdminWorkersPage({
  searchParams,
}: {
  searchParams: Promise<{ worker?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/access");
  if (!canManageCampus(session)) redirect("/app");

  const { worker } = await searchParams;

  return (
    <DashboardPage
      title="Maintenance Workers"
      description="Manage worker profiles, availability, and assigned tickets."
    >
      <AdminUserManagementPanel
        currentUserId={session.id}
        canDesignateCoordinators={session.role === "ADMIN"}
        workerDirectory
        initialWorkerId={worker}
        key={worker ?? "directory"}
      />
    </DashboardPage>
  );
}
