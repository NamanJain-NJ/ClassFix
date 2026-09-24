import { DashboardPage } from "@/components/app/dashboard-page";
import { AdminUserManagementPanel } from "@/components/admin/admin-user-management-panel";
import { getCurrentSession } from "@/lib/auth/session";

export default async function AdminUsersPage() {
  const session = await getCurrentSession();

  return (
    <DashboardPage
      title="User Management"
      description="Manage campus accounts, Class Representative assignments, maintenance staff, and account recovery."
    >
      <AdminUserManagementPanel currentUserId={session?.id} />
    </DashboardPage>
  );
}

