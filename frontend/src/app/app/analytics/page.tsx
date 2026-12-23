import { redirect } from "next/navigation";
import { AdminAnalyticsPanel } from "@/components/admin/admin-analytics-panel";
import { DashboardPage } from "@/components/app/dashboard-page";
import { getCurrentSession } from "@/lib/auth/session";

export default async function AnalyticsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/access");
  if (session.role !== "ADMIN") redirect("/app");

  return (
    <DashboardPage title="Analytics" description="Track campus ticket volume, repair progress, and demand by classroom.">
      <AdminAnalyticsPanel />
    </DashboardPage>
  );
}
