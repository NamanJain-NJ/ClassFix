import type { Metadata } from "next";
import { SystemStatus } from "@/components/system-status";
import { SimplePage } from "@/components/layout/simple-page";

export const metadata: Metadata = {
  title: "Service status",
  description: "Live ClassFix API and database health from the running backend.",
};

export default function StatusPage() {
  return (
    <SimplePage title="Service status">
      <p>
        This page reports whether the ClassFix API process is reachable. It is not a classroom
        dashboard and does not show ticket counts.
      </p>
      <SystemStatus />
    </SimplePage>
  );
}
