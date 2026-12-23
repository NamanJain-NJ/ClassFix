import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { QrReportForm } from "@/components/report/qr-report-form";
import { SimplePage } from "@/components/layout/simple-page";
import { ButtonLink } from "@/components/ui/button-link";
import { getCurrentSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Classroom report",
  robots: { index: false, follow: false },
};

type ReportPageProps = {
  params: Promise<{ token: string }>;
};

export default async function ReportFromQrPage({ params }: ReportPageProps) {
  const { token } = await params;
  const session = await getCurrentSession();
  if (session?.role !== "CR") {
    redirect(`/access?next=${encodeURIComponent(`/report/${token}`)}`);
  }

  return (
    <SimplePage title="Report a classroom issue">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p>Signed in as {session.displayName}</p>
        <ButtonLink href="/app" variant="outline">Go to my dashboard</ButtonLink>
      </div>
      <div className="mt-6">
        <QrReportForm token={token} />
      </div>
    </SimplePage>
  );
}
