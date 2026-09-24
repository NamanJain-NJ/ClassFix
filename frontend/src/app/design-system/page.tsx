import type { Metadata } from "next";
import Link from "next/link";
import { DesignSystemGallery } from "@/components/design-system/gallery";
import { Container } from "@/components/layout/container";

export const metadata: Metadata = {
  title: "Design system",
  description: "ClassFix UI primitives, tokens, and states. Not an operational dashboard.",
  robots: { index: false, follow: false },
};

export default function DesignSystemPage() {
  return (
    <div className="min-h-full bg-background">
      <header className="border-b border-border bg-card">
        <Container className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <p className="text-caption font-medium uppercase tracking-wide text-muted-foreground">ClassFix</p>
            <h1 className="font-heading text-title font-semibold">Design system</h1>
          </div>
          <nav className="flex gap-3 text-sm">
            <Link className="underline-offset-4 hover:underline" href="/">
              Home
            </Link>
            <Link className="underline-offset-4 hover:underline" href="/design-system/shell">
              Application shell
            </Link>
          </nav>
        </Container>
      </header>
      <main id="main-content" className="py-8">
        <Container className="space-y-4">
          <p className="max-w-prose text-body text-muted-foreground">
            Reusable components for CR, maintenance, and admin screens. Examples on this page are labels only. They
            are not live campus data.
          </p>
          <DesignSystemGallery />
        </Container>
      </main>
    </div>
  );
}
