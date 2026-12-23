import { canManageCampus } from "@/lib/auth/roles";
import { getCurrentSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { DashboardPage } from "@/components/app/dashboard-page";
import { AdminAssetManagementPanel } from "@/components/admin/admin-asset-management-panel";

export default async function AssetsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/access");
  if (!canManageCampus(session)) redirect("/app");

  return (
    <DashboardPage
      title="Asset Inventory"
      description="Track and inspect physical equipment across all campus classrooms, manage tags, and toggle operational status."
    >
      <AdminAssetManagementPanel />
    </DashboardPage>
  );
}

