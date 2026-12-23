import { Container } from "@/components/layout/container";
import { SiteShell } from "@/components/layout/site-shell";

export function SimplePage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <SiteShell>
      <main id="main-content" className="flex-1 py-12 sm:py-16">
        <Container className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl text-foreground">{title}</h1>
          <div className="mt-6 space-y-4 text-base leading-7 text-muted-foreground">{children}</div>
        </Container>
      </main>
    </SiteShell>
  );
}
