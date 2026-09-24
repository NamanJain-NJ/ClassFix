import { DashboardPage } from "@/components/app/dashboard-page";
import { AdminAssetManagementPanel } from "@/components/admin/admin-asset-management-panel";

export default function AdminAssetsPage() {
  return (
    <DashboardPage
      title="Asset Inventory"
      description="Track and inspect physical equipment across all campus classrooms, manage tags, and toggle operational status."
    >
      <AdminAssetManagementPanel />
    </DashboardPage>
  );
}

