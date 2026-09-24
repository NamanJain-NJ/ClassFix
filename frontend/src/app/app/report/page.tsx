import { DashboardPage } from "@/components/app/dashboard-page";
import { ReportIssuePanel } from "@/components/tickets/report-issue-panel";

export default function ReportIssuePage() {
  return (
    <DashboardPage
      title="Report issue"
      description="Tell maintenance what is wrong in a classroom assigned to you."
    >
      <ReportIssuePanel channel="STANDARD" />
    </DashboardPage>
  );
}
