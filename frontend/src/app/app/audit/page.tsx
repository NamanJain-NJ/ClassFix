import { DashboardPage } from "@/components/app/dashboard-page";
import { AdminAuditLogPanel } from "@/components/admin/admin-audit-log-panel";

export default function AdminAuditPage() {
  return (
    <DashboardPage
      title="Audit Log"
      description="Inspect immutable records of administrative actions, account changes, password resets, and ticket transitions."
    >
      <AdminAuditLogPanel />
    </DashboardPage>
  );
}

