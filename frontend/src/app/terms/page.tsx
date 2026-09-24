import type { Metadata } from "next";
import { SimplePage } from "@/components/layout/simple-page";

export const metadata: Metadata = {
  title: "Terms",
  description: "Placeholder terms of use for ClassFix until institutional terms are published.",
};

export default function TermsPage() {
  return (
    <SimplePage title="Terms">
      <p>
        This is a placeholder. Terms of use will be published when the institution is ready to
        operate ClassFix with named accounts.
      </p>
      <p>
        Access to classroom data, if granted later, will be limited to authorized roles. This
        public website does not provide that access.
      </p>
    </SimplePage>
  );
}
