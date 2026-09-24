import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { QrReportForm } from "@/components/report/qr-report-form";
import { SimplePage } from "@/components/layout/simple-page";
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
  if (!session) {
    redirect(`/access?next=${encodeURIComponent(`/report/${token}`)}`);
  }

  return (
    <SimplePage title="Report a classroom issue">
      <p>
        This page opened from a classroom QR code. The QR only identifies the room. Your signed-in Class
        Representative account is what authorizes the report.
      </p>
      <div className="mt-6">
        <QrReportForm token={token} />
      </div>
    </SimplePage>
  );
}
