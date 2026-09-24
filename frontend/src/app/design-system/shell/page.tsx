import type { Metadata } from "next";
import Link from "next/link";
import { ShellPreview } from "@/components/design-system/shell-preview";
import { Container } from "@/components/layout/container";

export const metadata: Metadata = {
  title: "Application shell",
  robots: { index: false, follow: false },
};

export default function DesignSystemShellPage() {
  return (
    <div className="min-h-full bg-background">
      <header className="border-b border-border bg-card">
        <Container className="flex flex-wrap items-center justify-between gap-3 py-4">
          <h1 className="font-heading text-title font-semibold">Application shell</h1>
          <Link className="text-sm underline-offset-4 hover:underline" href="/design-system">
            Back to components
          </Link>
        </Container>
      </header>
      <main id="main-content" className="py-8">
        <Container>
          <ShellPreview />
        </Container>
      </main>
    </div>
  );
}
