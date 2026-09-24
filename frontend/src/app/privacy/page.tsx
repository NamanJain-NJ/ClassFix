import type { Metadata } from "next";
import { SimplePage } from "@/components/layout/simple-page";

export const metadata: Metadata = {
  title: "Privacy",
  description: "Placeholder privacy notice for ClassFix until an institutional policy is published.",
};

export default function PrivacyPage() {
  return (
    <SimplePage title="Privacy">
      <p>
        This is a placeholder. A full privacy notice will be published when the institution defines
        how ClassFix account data, tickets, and logs are retained.
      </p>
      <p>
        Until that policy exists, treat this page as a marker in the site navigation—not as a
        complete legal notice.
      </p>
    </SimplePage>
  );
}
